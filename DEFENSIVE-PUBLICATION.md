# IVR-to-Realtime Anti-Language-Drift Session-Instruction Injection

### Preserving a caller's IVR-selected language across a stateless handoff into a realtime conversational voice LLM by injecting an imperative, persistent, anti-mirroring single-language session instruction

---

| Field | Value |
|-------|-------|
| **Document type** | Technical Defensive Publication (public prior art) |
| **Title** | IVR-to-Realtime Anti-Language-Drift Session-Instruction Injection |
| **Author** | Gustavo Assuncao, PhD |
| **Publisher / Copyright** | Gus IT LLC (Florida, USA) |
| **Publication date** | 2026-06-26 |
| **Version** | 1.0 |
| **Classification** | Public |
| **License** | AGPL-3.0-or-later (copyleft) + commercial license available (Gus IT LLC) |
| **Deposit channel** | To be assigned (IP.com / Zenodo / arXiv) — establishes a public, dated, citable prior-art record. |
| **Field** | Language continuity in real-time voice agents; cross-subsystem voice-handoff state transfer. |

---

## Abstract

A realtime conversational voice LLM tends to **mirror the language of its
conversation history** and of the caller's most recent utterance. When such an
agent is reached through a preceding DTMF interactive-voice-response (IVR) menu in
which the caller has explicitly **selected a language** ("press 2 for French"),
two structural facts conspire to lose that selection: the IVR subsystem and the
realtime-voice subsystem are **two disjoint processes joined only by a stateless
HTTP redirect**, and the realtime model's mirroring tendency silently overrides a
one-time greeting in the chosen language. This publication discloses a mechanism
with two cooperating parts. First, a **language carrier** records the
IVR-selected language at the instant of DTMF selection, **keyed by caller
identity**, and threads it across the stateless redirect as a query parameter
backed by a **short-lived, single-consumption server-side map** so it cannot leak
to a later call. Second, at realtime-session-open the system resolves the
effective language by a defined **four-source precedence** (IVR selection →
returning-caller stored preference → persona default → platform default) and
injects into the model session an **imperative, persistent, anti-mirroring
single-language instruction** — a directive of the form "speak ONLY in {language}
for the entire conversation; do NOT switch even if previous conversation history
is in another language." The instruction is characterized by being (a) part of the
**durable session instructions** rather than a one-shot greeting, and (b)
**explicitly anti-mirroring** — it names the model behavior it suppresses. We
present architecture, sequence, state-machine and data-model diagrams; a
clean-room Node.js reference implementation; a prior-art delta against the closest
references (US 9,667,785; US 9,401,993; US 9,654,631; US 12,293,161); an
evaluation methodology; and an enumerated list of fifteen inventive aspects. The
publication is intentionally public to bar later patenting by others.

---

## 1. Executive Summary

### 1.1 Thesis

When a multilingual voice front-end is built from **two independent
subsystems** — a stateless DTMF IVR and a realtime conversational voice LLM — the
caller's language selection is lost twice: once because **no state survives the
redirect** that joins the subsystems, and again because the realtime model
**mirrors history language** even when correctly greeted. Both losses are fixed
by treating the selected language as a value that must be (a) **carried** across
the disjoint boundary and (b) **locked** by an *imperative, persistent,
anti-mirroring* session instruction rather than expressed merely as a greeting.

### 1.2 Contributions

| # | Contribution | Where |
|---|--------------|-------|
| C1 | A **language carrier** that records the IVR-selected language **at DTMF selection**, keyed by caller identity, and threads it across a **stateless redirect** joining two disjoint voice subsystems. | §6, §7.1–§7.2 |
| C2 | **Single-consumption** carrier semantics: the carrier entry is read **once** at session open and then **deleted**, so a stale selection cannot bleed into a subsequent call from the same number. | §7.2 |
| C3 | A **four-source precedence resolver** (IVR → returning-caller memory → persona default → platform default) for the effective language. | §7.3 |
| C4 | An **imperative, persistent, anti-mirroring single-language session instruction** injected into the realtime model session — the characterizing feature. | §7.4 |
| C5 | The instruction's distinction from a **one-shot greeting**: it lives in the **durable session instructions**, survives turns, and is re-asserted. | §7.4, §7.5 |
| C6 | A clean-room **reference implementation** reducing the method to practice. | §9, Appendix C |

### 1.3 Headline statement

> A method for preserving a caller-selected language across an
> interactive-voice-response-to-realtime-language-model handoff by (i) carrying
> the IVR-selected language across a stateless redirect via a caller-keyed,
> single-consumption carrier, and (ii) injecting into the realtime model session
> an **imperative, persistent instruction to speak only in the selected language
> and not to switch even when the conversation history is in another language**,
> thereby overriding the model's history-mirroring tendency.

### 1.4 Scope — what this is and is NOT

**It is:** a method for transferring a discrete language selection across two
disjoint, statelessly-joined voice subsystems, and for *locking* that language in
a realtime conversational LLM against its mirroring tendency.

**It is NOT:** an automatic language-**detection** system (the language here is
**explicitly selected** by DTMF, not inferred from audio); a TTS voice-selection
mechanism (selecting `Polly.Vicki` for German is known art and is *not* the
inventive point); a translation system; or a claim that any *individual*
ingredient (passing a locale in a query string; setting an IVR voice; prompting
an LLM) is novel in isolation. The disclosed point is the **combination** —
cross-subsystem carry across a stateless boundary **plus** an imperative
anti-mirroring persistent session instruction.

---

## 2. Introduction & Motivation

### 2.1 The concrete problem

A customer calls a business line. The DTMF IVR offers: "For English press 1; pour
le français appuyez sur 2." The caller presses 2. The IVR plays a brief French
confirmation and **redirects** the call to the AI voice agent. The agent answers
in **English** — or starts in French and, after the caller's second or third
turn, **drifts** back to English or to the language of whatever the model saw most
recently in the conversation history. To the caller this is a defect: "I chose
French and the robot keeps speaking English."

### 2.2 Why this happens — two independent causes

1. **Disjoint subsystems joined by a stateless redirect.** The IVR (a TwiML/DTMF
   handler) and the realtime voice agent (a WebRTC/realtime-LLM bridge) are
   **separate processes** with **no shared session object**. They are joined only
   by an HTTP **redirect** that carries no state by default. Unless the selected
   language is *explicitly threaded through* the redirect, it is gone the instant
   the IVR hands off.

2. **The realtime model mirrors history language.** A realtime conversational LLM
   has a strong learned tendency to **answer in the language of the most recent
   conversation history / the caller's last utterance**. A one-time system
   greeting in the selected language does **not** suppress this: once the
   conversation has any turns in another language (e.g. a returning-caller summary
   in English, or the caller saying "hello" before switching), the model reverts.
   The selection is overridden silently.

### 2.3 The "tax" of naive fixes

| Naive fix | Why it fails |
|-----------|--------------|
| **Set the IVR TTS voice to the chosen language** | Fixes the IVR's own prompts only; says nothing to the *downstream realtime model*. The handoff still loses the selection. |
| **Pass the locale in the query string and greet in that language once** | Carries the value but uses it only for a **one-shot greeting**; the model's mirroring tendency overrides it after a few turns. |
| **Detect language from the caller's audio** | Ignores the caller's **explicit** selection; mis-detects on short/code-switched utterances; and still does not bind the realtime model to one language. |
| **Re-prompt every turn "speak French"** | Works but is wasteful and brittle; the disclosed method makes the directive **persistent** in the session instructions instead. |

### 2.4 Why now

Realtime conversational voice LLMs (turn-detecting, full-duplex) are new enough
that the **history-mirroring** failure mode under an upstream explicit selection
is itself new. Earlier IVR systems handed off to scripted TTS or to a human, where
"language" meant "which prompt file / which agent queue" — there was no
generative model with a mirroring tendency to override. The combination of (a)
stateless cross-subsystem handoff and (b) a generative model that mirrors history
is the precise context this disclosure addresses.

---

## 3. Problem Statement

### 3.1 Formal framing

Let the call traverse two subsystems `I` (IVR) and `R` (realtime), joined by a
stateless transition `t: I → R` that preserves only an explicit parameter set `P`.
At the IVR a caller `c` (identified by `id(c)`, e.g. caller number) selects a
language `ℓ ∈ L` by DTMF. The realtime subsystem opens a model session `s` and
must cause `s` to converse in a single language `lock(s) = ℓ` for the call's
duration, **despite** a model bias `B` that maps the session's effective language
toward `lang(history(s))`.

We require: (1) `ℓ` selected in `I` reaches `R` despite `t` being stateless; (2)
`lock(s) = resolve(ℓ, mem(c), default(persona), default(platform))` for a defined
precedence; (3) the realtime model honors `lock(s)` across all turns, i.e. the
injected instruction dominates `B`.

### 3.2 Requirements

| ID | Requirement | Satisfied in |
|----|-------------|--------------|
| **R1** | The IVR shall record the caller's **DTMF-selected** language **at selection time**, keyed by caller identity. | §7.1 |
| **R2** | The selected language shall be **carried across the stateless redirect** joining the IVR and realtime subsystems. | §7.2 |
| **R3** | The carrier entry shall be **consumed once** (read then deleted) at session open, so it cannot leak to a later call from the same caller. | §7.2 |
| **R4** | The effective language shall be resolved by a **defined precedence** over multiple sources. | §7.3 |
| **R5** | At realtime-session-open, an **imperative single-language instruction** shall be injected into the model session. | §7.4 |
| **R6** | The instruction shall be **anti-mirroring** — it shall explicitly direct the model **not to switch even if conversation history is in another language**. | §7.4 |
| **R7** | The instruction shall be **persistent** — part of the durable session instructions, not a consumed one-shot greeting. | §7.4, §7.5 |
| **R8** | The mechanism shall require **no shared session object** between the two subsystems (must work over a stateless boundary). | §6, §7.2 |
| **R9** | A **returning caller's** stored language preference shall participate in the precedence and be updatable. | §7.3, §8 |
| **R10** | The mechanism shall **degrade gracefully** to a platform default when no selection or preference exists. | §7.3, §11 |

---

## 4. Related Work & Prior Art

We build on a mature lineage; none of these ingredients is claimed novel in
isolation. The contribution is the combination and the realtime-LLM anti-mirroring
framing (§5). Reference numbers below were retrieved during a screening-grade
prior-art search (2026-06-26; Google Patents + USPTO Public Search).

| Source | What we acknowledge it teaches |
|--------|-------------------------------|
| **US 9,667,785 B2** — *preserving call language across diverted calls* | The closest reference: carrying a previously-established **call language** across a **diverted/transferred** call so the next leg uses the same language. Establishes "carry the call's language across a transfer." |
| **US 9,401,993 B1** / **US 9,654,631 B2** — *IVR automatic language selection* | A caller's IVR language selection (explicit or detected) used to **route** the call and to **select prompts / a TTS voice** in that language. Establishes "IVR selects a language and uses it for IVR-side output/routing." |
| **US 12,293,161 B2** — *real-time translation* | Real-time translation between languages in a conversation. Establishes "make a conversation work across languages," but by **translating**, not by **locking a generative model to one selected language**. |
| **Realtime-LLM turn detection / session configuration** (vendor realtime-voice APIs) | A realtime conversational model whose behavior is configured by **session instructions** updated at session open; turn detection. Establishes the substrate into which an instruction is injected. |
| **Passing a locale via query string** | The generic web technique of threading a parameter across an HTTP redirect. |

A partner-level patentability screen rated this subject matter **≈ US 35 / DE
28** and concluded it is **near-anticipated**: US 9,667,785 already preserves call
language across diverted calls, and the IVR-language-selection family covers IVR
selection. Only the realtime-LLM **anti-mirroring instruction** is arguably new,
and it is a short prompt directive that is easily designed around. The recommended
posture was **defensive publication, do not file**. This document is that
publication.

---

## 5. Prior-Art Delta

| Prior source | What it has | What it LACKS | What THIS adds |
|--------------|-------------|---------------|----------------|
| **US 9,667,785** (call language across diverted calls) | Carries an established call language across a **transfer/diversion** between like telephony legs. | A handoff between **two disjoint subsystems** (DTMF IVR → realtime **generative LLM**) over a **stateless** boundary; an instruction that fights a model's **mirroring** tendency. | Caller-keyed single-consumption carry across a stateless IVR→realtime-LLM boundary **plus** an anti-mirroring persistent session instruction. |
| **US 9,401,993 / US 9,654,631** (IVR language selection) | Caller selects a language at the IVR; used to **route** and to pick **IVR prompts / TTS voice**. | Use of the selection to **bind a downstream realtime generative model** to one language against history-mirroring. | The selection is threaded **beyond the IVR** into a realtime model session and **locked** there by directive. |
| **US 12,293,161** (real-time translation) | Makes a conversation cross-lingual by **translating**. | Honoring an **explicit single-language selection** by **constraining one model to one language** (no translation). | A *lock*, not a translation: one model, one selected language, no switching. |
| **Realtime-voice session config** | Injects **session instructions** at open; turn detection. | The specific **anti-mirroring** content ("do not switch even if history is in another language") and the **cross-subsystem carry** feeding it. | Names and suppresses the mirroring failure mode in a **persistent** instruction fed by an upstream IVR selection. |
| **Query-string locale passing** | Threads a parameter across a redirect. | Caller-keyed, **single-consumption** server-side backing; precedence resolution; the anti-drift instruction. | A consumable caller-keyed carrier + precedence + the locking instruction. |

**The characterizing delta (R5–R7):** prior art either (i) carries a language
across like telephony legs, (ii) selects an IVR language for routing/voice, or
(iii) translates. None **carries a DTMF selection across a stateless boundary into
a realtime generative model and then locks that model to the selected language
with an imperative, persistent, *anti-mirroring* instruction**. That combination
is the disclosed point — and, being a short prompt directive, it is published
defensively rather than filed.

---

## 6. System Architecture

### 6.1 Components

| Component | Responsibility |
|-----------|----------------|
| **IVR handler (subsystem I)** | Plays the DTMF menu; on a language-selecting digit, records the selection into the carrier (keyed by caller id) and appends it to the redirect. |
| **Language carrier** | A short-lived, single-consumption store mapping `callerId → selectedLanguage`, plus the redirect query parameter that mirrors it. The redundancy makes the carry robust if either path is dropped. |
| **Stateless transition** | The HTTP redirect from I to R. Carries no session; only the explicit parameter set survives. |
| **Realtime bridge (subsystem R)** | On session open, resolves the effective language (precedence), composes the anti-drift instruction, and injects it into the model session. |
| **Precedence resolver** | Pure function selecting the effective language from {IVR selection, returning-caller memory, persona default, platform default}. |
| **Caller memory** | Per-caller persistent record incl. `preferred_language`, updated after the call. |
| **Realtime model session** | The conversational LLM session whose **durable instructions** receive the injected directive. |

### 6.2 Architecture diagram

```mermaid
flowchart TB
    CALLER(["Caller"]) --> IVR

    subgraph I["Subsystem I — DTMF IVR (stateless)"]
        IVR["IVR handler"]
        SEL["Digit = language select<br/>(e.g. press 2 = French)"]
        IVR --> SEL
    end

    CARRIER[("Language carrier<br/>callerId → lang<br/>(short-lived, single-use)")]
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

### 6.3 Cross-cutting properties

- **Stateless-boundary tolerance (R8).** No shared session object is assumed; the
  carry uses a redirect parameter **and** a caller-keyed server-side map, so the
  selection survives even if one channel is dropped.
- **Single consumption (R3).** The carrier entry is deleted on read, preventing a
  stale selection from leaking into a later call from the same number.
- **Persistence over a one-shot greeting (R7).** The directive is part of the
  durable session instructions, so it survives every turn — unlike a greeting.
- **Graceful degradation (R10).** Absent any selection/preference, the resolver
  yields the platform default; the call still proceeds.

---

## 7. Detailed Mechanics

### 7.1 Recording the DTMF selection (R1)

When the IVR processes a digit that maps to a language selection, the handler
records the chosen language **keyed by the caller's identity** (e.g. the caller's
phone number), at the moment of selection:

```
onDigit(menu, digit, callerId):
  option = menu.optionFor(digit)
  if option.selectsLanguage:
      lang = option.language               # e.g. 'fr'
      carrier.record(callerId, lang)       # caller-keyed, short-lived
      return redirectTo(R, params={ lang, sid, persona })   # ALSO on the redirect
```

The language is captured **at selection time**, not inferred later from audio.

### 7.2 Carrying across the stateless boundary (R2, R3, R8)

The IVR→realtime transition is a **stateless redirect**; the two subsystems share
no session. The selection is therefore carried **two ways** for robustness:

1. as a **query parameter** on the redirect (`?lang=fr`), and
2. in a **server-side carrier map** keyed by caller id.

At session open, the realtime bridge reads the caller-keyed carrier entry, and —
crucially — **consumes it (deletes it)** so the same number's *next* call is not
polluted by a stale value:

```
sessionOpen(callerId, queryParams):
  ivrLang = carrier.read(callerId) || queryParams.lang || null
  carrier.delete(callerId)            # single-consumption (R3)
  ...
```

If the server-side map was lost (e.g. process restart), the query parameter still
delivers the selection — and vice-versa.

### 7.3 Precedence resolution (R4, R9, R10)

The effective language to lock is resolved by a **defined precedence**:

```
resolve(ivrLang, memoryLang, personaDefault, platformDefault):
  if ivrLang and ivrLang != platformDefault:  return ivrLang      # 1. explicit IVR selection wins
  if memoryLang:                              return memoryLang    # 2. returning-caller preference
  if personaDefault:                          return personaDefault # 3. the answering persona's default
  return platformDefault                                           # 4. platform default
```

An **explicit IVR selection dominates** because it is the caller's most recent,
deliberate signal. (The guard `ivrLang != platformDefault` reflects that the
platform-default selection at the IVR carries no additional information beyond the
fallback; the empirically-chosen ordering and any tie-break thresholds are
[WITHHELD — trade secret].) A returning caller's stored preference is next, then
the answering persona's default, then the platform default. The chosen language is
normalized to a human-readable name (`fr → "French"`) for inclusion in the
instruction.

### 7.4 The anti-drift session instruction (R5, R6, R7 — characterizing feature)

At session open, after resolution, the bridge **composes and injects** into the
realtime model session an instruction with three obligatory properties:

1. **Imperative & single-language:** "You MUST speak ONLY in {language} for this
   entire conversation."
2. **Explicitly anti-mirroring (R6):** "Do NOT switch languages even if previous
   conversation history is in another language." — this clause *names the failure
   mode it suppresses*; it is the element that distinguishes the instruction from a
   generic "respond in {language}" prompt.
3. **Persistent (R7):** the clause is placed in the **durable session
   instructions** (the configuration that governs every model turn), optionally
   re-asserted on the first turn's prompt — **not** consumed like a one-shot
   greeting.

```
composeInstruction(language, fromIvr):
  base = `LANGUAGE: You MUST speak ONLY in ${language} for this entire conversation.`
  if fromIvr:  base += ` The caller selected ${language} from the IVR menu.`
  base += ` Do NOT switch languages even if previous conversation history is`
        + ` in another language.`
  return base
```

The composed instruction is merged into the session's instruction set
(`session.update`-style configuration), so it is in force from turn one and
persists. A separate **greeting** in the selected language may also be requested,
but the greeting is *not* the locking mechanism — the persistent anti-mirroring
clause is.

### 7.5 Why persistence (not a greeting) matters

A one-shot greeting in French sets the *first* utterance but does not govern
subsequent turns; the moment the history contains another language (a returning
caller's English summary; the caller's "hello"), the model's mirroring tendency
re-asserts. By placing the directive in the **durable instructions**, it is
re-applied on **every** turn, so the model is continuously instructed to ignore
history language. This is the difference between *speaking* French once and *being
locked to* French.

### 7.6 Updating caller memory (R9)

After the call, the resolved/observed language is written back to the caller's
persistent record (`preferred_language`), so a returning caller who does not
re-select at the IVR still receives the correct language via precedence step 2.

### 7.7 Error handling & configuration

- **No selection.** Resolver yields the platform default; call proceeds (R10).
- **Carrier miss.** Query parameter is the fallback; if both are absent, step into
  precedence at memory/persona/platform.
- **Stale carrier entry.** Prevented by single-consumption deletion (R3); entries
  may additionally carry a short TTL [WITHHELD — trade secret].
- **Configuration points.** Platform default language; persona default language;
  carrier TTL; the human-readable language-name map; whether to re-assert the
  directive on the first turn.

---

## 8. Data Model

```mermaid
erDiagram
    CALLER_MEMORY {
        string phone PK
        string first_name
        string last_name
        string preferred_language
        string last_persona
        text   last_summary
        timestamptz updated_at
    }
    LANGUAGE_CARRIER {
        string caller_id PK
        string selected_language
        timestamptz recorded_at
        timestamptz expires_at
    }
    CALL_LOG {
        string call_sid PK
        string caller_id
        string menu_key
        string digit_pressed
        string selected_language
        string effective_language
        string routed_persona
        timestamptz at
    }

    CALLER_MEMORY ||--o{ CALL_LOG : "preference informs"
    LANGUAGE_CARRIER ||--o{ CALL_LOG : "selection recorded in"
```

**Field notes.**

- `language_carrier` is logically ephemeral (often an in-memory map); the table
  form is shown for completeness. `caller_id` PK + single-consumption delete
  satisfies R3; `expires_at` is an optional defensive TTL.
- `caller_memory.preferred_language` provides precedence step 2 (R9) and is
  updated post-call (§7.6).
- `call_log` records both the **selected** and the **effective** language for
  audit and for measuring drift incidents.

The DDL is reproduced in `src/schema.sql`.

---

## 9. Reference Implementation & Enablement

### 9.1 What `src/` demonstrates

`src/anti-drift.js` is a **clean-room, dependency-free Node.js** implementation of
the full mechanism: a caller-keyed single-consumption carrier, the four-source
precedence resolver, and the anti-drift instruction composer. `src/example.js`
simulates a DTMF selection, a stateless redirect, and a session open, and asserts
that (a) the IVR selection is carried and consumed once, (b) precedence resolves
correctly across all four sources, and (c) the composed instruction contains the
imperative single-language clause **and** the explicit anti-mirroring clause.
`src/schema.sql` gives the relational form.

### 9.2 How it reduces the invention to practice

The reference code exhibits, end to end and runnably:

- **R1/R2/R8** — `recordSelection()` + redirect param carry the selection across a
  simulated stateless boundary with no shared session.
- **R3** — `consume()` reads then deletes; a second read returns null.
- **R4/R9/R10** — `resolveLanguage()` implements the four-source precedence and
  degrades to the platform default.
- **R5/R6/R7** — `composeInstruction()` emits an imperative single-language
  directive that **includes** the anti-mirroring clause; a self-check asserts both
  clauses are present.

### 9.3 Configuration points exposed

`createHandoff({ platformDefault, languageNames, carrierTtlMs, now })` — the `now`
injector makes TTL/expiry deterministically testable; `platformDefault` and
`languageNames` are configurable; `carrierTtlMs` bounds stale entries.

This is **illustrative, not production** code: no telephony, no real LLM session,
no persistence — the persistence shape is in `schema.sql`.

---

## 10. Worked Example / Scenario

**Setup.** Platform default = English. Persona `support-agent` default = English.
Returning caller `+15551234567` has `preferred_language = "German"` in memory.

**Scenario A — explicit IVR selection wins.** The caller presses **2 (French)**.

| Step | Effect |
|------|--------|
| IVR records | `carrier[+15551234567] = "fr"`; redirect `?lang=fr` |
| Session open | reads `fr`, **deletes** carrier entry |
| Resolve | IVR `fr` ≠ default ⇒ effective = **French** (beats stored German) |
| Inject | "You MUST speak ONLY in French … Do NOT switch even if history is in another language." |
| Result | Agent converses in French for the whole call. |

**Scenario B — returning caller, no re-selection.** The same caller calls later
and does **not** select a language (or selects English-default).

| Step | Effect |
|------|--------|
| Session open | carrier empty (consumed last time / none) |
| Resolve | no IVR ⇒ memory **German** wins |
| Inject | locked to German. |

**Scenario C — single-consumption prevents leakage.** Immediately after Scenario
A, an *unrelated* call arrives from the same number with no selection. Because the
French entry was **deleted** on consumption, the resolver falls through to memory
(German), not the stale French — proving R3.

**Sequence (Scenario A):**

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
    RB->>CAR: read(+1555...) ⇒ "fr"
    RB->>CAR: delete(+1555...)  (single-consumption)
    Note over RB: resolve: IVR fr beats memory de ⇒ French
    RB->>LLM: session.update { instructions += "speak ONLY in French;<br/>do NOT switch even if history is another language" }
    LLM-->>C: greets and converses in French (all turns)
```

---

## 11. Security, Safety & Failure Modes

### 11.1 STRIDE-style threat table

| Threat | Vector | Mitigation in the model |
|--------|--------|-------------------------|
| **Spoofing** | A redirect forged with `?lang=` for another caller. | The carrier is keyed by caller id; the redirect param is corroborated by the server-side map; identity is established upstream by the telephony layer (out of scope). |
| **Tampering** | Altering the stored preference to force a language. | `caller_memory` writes require the same auth as other caller data (out of scope); the effective language only affects conversation language, not authorization. |
| **Repudiation** | "I asked for French." | `call_log` records both the **selected** and **effective** language with the call SID. |
| **Information disclosure** | Stale carrier entry leaking a prior caller's selection. | **Single-consumption deletion (R3)** + optional TTL; a stale entry cannot reach a later call. |
| **Denial of service** | Carrier map growth from abandoned selections. | TTL eviction + delete-on-consume bound the map size. |
| **Elevation of privilege** | n/a — language selection grants no privilege. | The mechanism affects only conversation language; it touches no authorization decision. |

### 11.2 Fail-safe posture

The mechanism is **fail-safe to the platform default**: any failure to carry or
resolve a selection yields the platform default language and a working call,
never a dropped call. The anti-drift instruction is additive; if it is somehow
omitted, the call still proceeds (in whatever language the model defaults to) —
the failure is graceful degradation, not an outage.

### 11.3 Additional failure modes

| Mode | Effect | Handling |
|------|--------|----------|
| Carrier lost on restart | Server-side map empty. | Query-param fallback delivers the selection. |
| Query param stripped by an intermediary | `?lang` absent. | Server-side carrier map delivers the selection. |
| Both lost | No IVR signal. | Precedence falls to memory → persona → platform default. |
| Caller code-switches mid-call | Model tempted to mirror. | Persistent anti-mirroring instruction (R7) re-applies every turn. |

---

## 12. Standards & Framework Mapping

We claim **semantic alignment**, not certification.

| Framework | Alignment |
|-----------|-----------|
| **W3C VoiceXML / CCXML** | The IVR menu/redirect model the carrier threads through. |
| **TwiML / telephony webhook redirects** | The stateless `<Redirect>` transition that motivates the carry. |
| **Realtime-voice session configuration** | The `session.update`-style durable-instruction surface into which the directive is injected. |
| **BCP 47 / ISO 639 language tags** | The language identifiers (`fr`, `de`) carried and normalized to display names. |

These mappings are **descriptive**; this disclosure asserts no certification.

---

## 13. Evaluation Methodology

Numbers below are **illustrative** placeholders to define *how* one would measure,
not measured results. Empirically-tuned thresholds are [WITHHELD — trade secret].

| Dimension | Metric | Method | Illustrative target |
|-----------|--------|--------|---------------------|
| **Carry success** | % of IVR selections that reach the realtime session | Instrument selection vs. session-open lang | 100% (with dual carry) |
| **Single-consumption** | % of next-calls free of stale selection | Property test: select, consume, re-open | 100% leak-free |
| **Drift rate** | % of calls where the agent's language ≠ selected language for any turn | Per-turn language classification on a call corpus | → 0 with persistent instruction; high with greeting-only |
| **Precedence correctness** | % of cases resolving to the spec's source order | Exhaustive enumeration of source combinations | 100% |
| **Graceful degradation** | % of no-selection calls that still complete | Synthetic no-selection calls | 100% |

**Interpretation.** The headline comparison is **drift rate** under a *persistent
anti-mirroring instruction* versus a *one-shot greeting*: the disclosed method's
value is that the former drives drift toward zero where the latter does not.

---

## 14. Novelty & Inventive Aspects

> These aspects are written in patent-claim style to delineate the disclosed
> subject matter for prior-art purposes. **No patent is sought**; this is a
> defensive publication placing the subject matter in the public domain. The
> partner screen rated this subject matter low (≈ US 35 / DE 28) and recommended
> publication, not filing.

### Aspect 1 (independent)

A method for preserving a caller-selected language across a handoff from an
interactive-voice-response (IVR) subsystem to a realtime conversational
language-model subsystem, the two subsystems being joined by a stateless
transition that preserves no shared session, the method comprising: recording, in
the IVR subsystem at the time a caller selects a language by a DTMF digit, the
selected language keyed by an identity of the caller; carrying the selected
language across the stateless transition to the realtime subsystem; at opening of
a model session in the realtime subsystem, resolving an effective language from at
least the carried selection; and injecting into the model session an imperative
instruction directing the model to speak only in the effective language for the
conversation and not to switch languages even when conversation history is in
another language, whereby the instruction overrides the model's tendency to mirror
the language of the conversation history.

### Dependent aspects

2. The method of aspect 1, wherein carrying the selected language comprises both
   (a) appending it as a parameter to the stateless transition and (b) storing it
   in a server-side map keyed by the caller identity, such that the selection
   survives loss of either channel.

3. The method of aspect 2, wherein the server-side map entry is **read once at
   session open and then deleted**, so that the selection cannot affect a
   subsequent call from the same caller.

4. The method of aspect 1, wherein resolving the effective language applies a
   **defined precedence** over a plurality of sources comprising the carried IVR
   selection, a stored preference of a returning caller, a default of the
   answering persona, and a platform default.

5. The method of aspect 4, wherein the **carried IVR selection takes precedence
   over** the returning caller's stored preference.

6. The method of aspect 1, wherein the injected instruction is placed in the
   **durable session instructions** that govern every turn of the model session,
   rather than in a one-time greeting, such that the instruction is re-applied on
   each turn.

7. The method of aspect 6, wherein the instruction **explicitly names the failure
   mode it suppresses** by directing the model not to switch languages even when
   the conversation history is in another language.

8. The method of aspect 1, wherein the caller identity is the caller's telephone
   number, and the recording occurs in the IVR digit-handling step that maps the
   pressed digit to a language selection.

9. The method of aspect 1, wherein the effective language is **normalized to a
   human-readable language name** for inclusion in the injected instruction.

10. The method of aspect 1, further comprising **writing the effective language to
    a persistent per-caller record** after the call, so that a subsequent call by
    the same caller resolves to that language by precedence without re-selection.

11. The method of aspect 1, wherein, absent any carried selection or stored
    preference, the method **degrades to a platform default language** and the
    call proceeds (fail-safe).

12. The method of aspect 1, wherein the realtime subsystem applies the **same**
    instruction injection regardless of whether the call is inbound or an outbound
    call placed by an autonomous persona.

13. The method of aspect 2, wherein the server-side map entry additionally carries
    a **short time-to-live** after which it is evicted even if not consumed.

14. The method of aspect 1, wherein the injected instruction is **merged into** an
    existing set of persona instructions for the model session without replacing
    them, such that the language lock co-exists with the persona's behavioral
    instructions.

15. The method of aspect 1, further comprising **logging both the selected
    language and the effective language** with a call identifier, enabling
    measurement of a language-drift rate across calls.

---

## 15. Limitations & Threats to Validity

- **The ingredients are individually known.** Carrying a call language across a
  transfer (US 9,667,785), IVR language selection (US 9,401,993 / US 9,654,631),
  passing a locale in a query string, and configuring an LLM by session
  instructions are all known. The disclosed point is the *combination* plus the
  **anti-mirroring** framing for a realtime generative model.
- **A short prompt directive is easily designed around.** This is precisely why
  the partner screen recommended defensive publication, not filing. We publish to
  bar later patenting, not to assert exclusivity.
- **Identity/telephony out of scope.** Caller identification, call routing, and
  authentication are assumed; only the language carry + lock is disclosed.
- **Empirically-tuned constants withheld.** Precedence tie-breaks, carrier TTL,
  and any confidence thresholds are [WITHHELD — trade secret]; they are not
  enabling-critical to the method.
- **Prior art is genuinely close.** A skeptical reader should weigh §5 carefully;
  the §103-style obviousness risk over US 9,667,785 + the IVR family is real, and
  is the reason for defensive publication.

---

## 16. Future Work & Open-Source Reference App

Planned: a self-contained **Anti-Drift Voice-Handoff Sandbox** open-source app — a
mock DTMF IVR, the caller-keyed carrier, the precedence resolver, and a mock
realtime session that **displays the exact instruction injected** and a per-turn
language trace — packaged as a container and deployable to a generic
Kubernetes/AKS cluster. It will let a reader simulate selections, returning
callers, restarts (carrier loss), and watch the resolved language and injected
directive. Roadmap and deployment sketch:
[docs/OPEN-SOURCE-APP.md](docs/OPEN-SOURCE-APP.md). Further work: a per-turn
drift detector that re-asserts the directive only when drift is detected; a
multi-party (conference) extension.

---

## 17. Conclusion

A multilingual voice front-end built from a stateless DTMF IVR and a realtime
conversational LLM loses the caller's language selection twice — across the
stateless handoff, and again to the model's history-mirroring tendency. This
disclosure fixes both: a **caller-keyed, single-consumption carrier** threads the
selection across the disjoint boundary, and an **imperative, persistent,
anti-mirroring single-language instruction** locks the realtime model to the
selected language. The characterizing element — an instruction that *names and
suppresses* the mirroring failure mode and lives in the durable session
instructions — is a short directive, easily designed around, and therefore
**published defensively** rather than filed. This document, with its enabling
reference implementation, is dated prior art so the technique remains free for all
to practice.

---

## Appendix A — Prior-Art Landscape (well-trodden vs. candidate-novel)

**Well-trodden (treat as known):**
- Preserving a call's language across a diverted/transferred call (US 9,667,785).
- IVR automatic/explicit language selection used for routing and TTS voice
  (US 9,401,993; US 9,654,631).
- Real-time translation of a conversation (US 12,293,161).
- Passing a locale across an HTTP redirect via a query parameter.
- Configuring a realtime LLM via session instructions at session open.

**Candidate-novel (the disclosed combination):**
- Carrying a **DTMF selection across a stateless boundary** between a DTMF IVR and
  a realtime **generative** model via a caller-keyed, **single-consumption**
  carrier.
- An **imperative, persistent, anti-mirroring** single-language session
  instruction that **names the history-mirroring failure mode** and overrides it.
- A four-source **precedence** (IVR → memory → persona → platform) feeding the
  lock.

**Honesty attestation.** The prior-art review here is **directional, not
exhaustive**; it reflects a screening-grade search (Google Patents + USPTO Public
Search, 2026-06-26), not a commissioned FTO/novelty search. The partner screen
rated this subject matter US ≈ 35 / DE ≈ 28 and recommended defensive publication.
Nothing here is a legal opinion.

## Appendix B — Glossary

| Term | Meaning |
|------|---------|
| **IVR** | Interactive Voice Response — the DTMF menu subsystem. |
| **DTMF** | The touch-tone digit a caller presses (e.g. "2"). |
| **Stateless transition** | The HTTP redirect joining the two subsystems; carries no shared session. |
| **Language carrier** | The caller-keyed, single-consumption store + redirect parameter that threads the selection. |
| **Single-consumption** | Read-once-then-delete semantics preventing stale leakage. |
| **Precedence resolver** | The function selecting the effective language across four sources. |
| **Anti-drift / anti-mirroring instruction** | The persistent, imperative directive that locks the model to one language and forbids switching on history. |
| **Realtime model session** | The conversational-LLM session whose durable instructions receive the directive. |
| **Drift** | The model answering in a language other than the selected one. |

## Appendix C — Reference-Implementation Index

| File | Purpose |
|------|---------|
| `src/anti-drift.js` | Clean-room engine: caller-keyed single-consumption carrier, four-source precedence resolver, anti-drift instruction composer. No telephony/LLM symbols. |
| `src/example.js` | Simulates DTMF selection → stateless redirect → session open; asserts carry, single-consumption, precedence, and presence of both instruction clauses. |
| `src/schema.sql` | Relational form of the data model (§8). |
| `src/README.md` | How to run; what it demonstrates; clean-room/illustrative disclaimer. |

## Appendix D — Defensive-Publication Deposit & Timestamp

- **Publication date:** 2026-06-26.
- **Publisher:** Gus IT LLC (Florida, USA). **Author:** Gustavo Assuncao, PhD.
- **Version:** 1.0. **License:** AGPL-3.0-or-later (copyleft) plus a commercial
  license available from Gus IT LLC. AGPL-3.0, via GPLv3 section 11, includes an
  express patent license.
- **Deposit channel:** to be assigned (IP.com / Zenodo / arXiv) — establishes a
  public, dated, citable prior-art record.
- **Statement of intent:** This disclosure is **intentionally public to bar later
  patenting by others**. By publishing a complete, enabling description with a
  working reference implementation, the publisher places the described method in
  the public domain as prior art so that it remains freely practiceable.

---

*© 2026 Gus IT LLC (Florida, USA). Dual-licensed under AGPL-3.0-or-later (copyleft)
or a commercial license from Gus IT LLC. This is a technical defensive publication,
not legal advice and not a patent application.*
