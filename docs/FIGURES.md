# Figures

*All Mermaid figures referenced by [../DEFENSIVE-PUBLICATION.md](../DEFENSIVE-PUBLICATION.md),
collected with captions. They render natively on GitHub.*

---

## Figure 1 — System architecture

The two disjoint subsystems (DTMF IVR on the left, realtime-LLM bridge on the
right) joined only by a stateless redirect. The language carrier and the redirect
parameter both thread the selection across; the precedence resolver feeds the
anti-drift instruction injected into the durable model session.

```mermaid
flowchart TB
    CALLER(["Caller"]) --> IVR

    subgraph I["Subsystem I — DTMF IVR (stateless)"]
        IVR["IVR handler"]
        SEL["Digit = language select<br/>(e.g. press 2 = French)"]
        IVR --> SEL
    end

    CARRIER[("Language carrier<br/>callerId -> lang<br/>(short-lived, single-use)")]
    SEL -- "record(callerId, lang)" --> CARRIER
    SEL -- "redirect ?lang=fr (stateless)" --> R

    subgraph R["Subsystem R — Realtime voice LLM bridge"]
        OPEN["Session open"]
        RES["Precedence resolver"]
        INJ["Compose + inject<br/>anti-drift instruction"]
        SESS["Realtime model session<br/>(durable instructions)"]
        OPEN --> RES --> INJ --> SESS
    end

    CARRIER -. "read-once + delete" .-> RES
    MEM[("Caller memory<br/>preferred_language")] -. fallback .-> RES
    PERSONA[("Persona default")] -. fallback .-> RES
    PLAT[("Platform default")] -. fallback .-> RES
    SESS -. "update after call" .-> MEM
```

---

## Figure 2 — Carry + resolve + inject state machine

The end-to-end decision procedure: record at DTMF selection, carry across the
stateless boundary, consume once, resolve by precedence, compose the anti-drift
instruction, inject, and proceed fail-safe to the platform default if nothing is
found.

```mermaid
stateDiagram-v2
    [*] --> AtIVR
    AtIVR: IVR plays menu
    AtIVR --> Selected: caller presses a language digit
    Selected: record(callerId, lang) and append ?lang to redirect
    Selected --> Handoff
    Handoff: stateless redirect to realtime subsystem
    Handoff --> Open
    Open: realtime session open
    Open --> Recover
    Recover: ivrLang = carrier.read(callerId) or query.lang
    Recover --> Consume
    Consume: carrier.delete(callerId)  (single-consumption)
    Consume --> Resolve
    Resolve: effective = precedence(ivrLang, memory, persona, platform)
    Resolve --> Compose
    Compose: build imperative single-language + anti-mirroring clause
    Compose --> Inject
    Inject: merge into durable session instructions
    Inject --> Converse: model speaks only in effective language
    Converse --> [*]
    Resolve --> Default: nothing found
    Default: effective = platform default (fail-safe)
    Default --> Compose
```

---

## Figure 3 — Precedence resolver decision tree

The four-source precedence that selects the effective language to lock. The
explicit IVR selection dominates; the platform default is the fail-safe leaf.

```mermaid
flowchart TD
    START(["resolve(ivrLang, memoryLang, personaDefault, platformDefault)"]) --> Q1
    Q1{"ivrLang present<br/>and != platform default?"}
    Q1 -- yes --> R1["effective = ivrLang<br/>(explicit IVR selection wins)"]
    Q1 -- no --> Q2
    Q2{"memoryLang present?<br/>(returning caller)"}
    Q2 -- yes --> R2["effective = memoryLang"]
    Q2 -- no --> Q3
    Q3{"personaDefault present?"}
    Q3 -- yes --> R3["effective = personaDefault"]
    Q3 -- no --> R4["effective = platformDefault<br/>(fail-safe)"]
```

---

## Figure 4 — Worked-example sequence (Scenario A: IVR French beats stored German)

End-to-end ALLOW-to-French for a returning caller (memory = German) who selects
French at the IVR. The carrier is consumed once; the durable instruction carries
the anti-mirroring clause.

```mermaid
sequenceDiagram
    participant C as Caller
    participant IVR as IVR handler (subsystem I)
    participant CAR as Language carrier
    participant RB as Realtime bridge (subsystem R)
    participant LLM as Realtime model session

    C->>IVR: press 2 (French)
    IVR->>CAR: record(+1555..., "fr")
    IVR-->>RB: HTTP redirect ?lang=fr  (stateless, no session)
    RB->>CAR: read(+1555...) -> "fr"
    RB->>CAR: delete(+1555...)  (single-consumption)
    Note over RB: resolve: IVR fr beats memory de => French
    RB->>LLM: session.update { instructions += "speak ONLY in French;<br/>do NOT switch even if history is another language" }
    LLM-->>C: greets and converses in French (every turn)
```

---

## Figure 5 — Single-consumption prevents stale leakage

Two successive calls from the same number. The French selection from call #1 is
deleted on consumption, so call #2 (no selection) falls through precedence to the
stored German rather than reusing the stale French — illustrating R3.

```mermaid
sequenceDiagram
    participant CAR as Language carrier
    participant RB as Realtime bridge

    Note over CAR,RB: Call #1 — caller selected French
    RB->>CAR: read(+1555...) -> "fr"
    RB->>CAR: delete(+1555...)
    Note over RB: locked to French

    Note over CAR,RB: Call #2 — same number, no selection
    RB->>CAR: read(+1555...) -> null (entry was deleted)
    Note over RB: precedence falls to memory = German<br/>(NOT stale French)
```

---

## Figure 6 — Greeting vs. persistent instruction (why persistence matters)

A one-shot greeting governs only the first utterance; once the history contains
another language the model mirrors it. The persistent durable instruction is
re-applied every turn and suppresses the drift.

```mermaid
flowchart LR
    subgraph GreetOnly["One-shot greeting only"]
        G1["Turn 1: French greeting"] --> G2["Turn 2: history has English"] --> G3["Turn 3: model MIRRORS -> English (DRIFT)"]
    end
    subgraph Persistent["Persistent anti-mirroring instruction"]
        P1["Turn 1: French + durable lock"] --> P2["Turn 2: lock re-applied"] --> P3["Turn 3: still French (NO DRIFT)"]
    end
```
