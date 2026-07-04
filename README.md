# IVR-to-Realtime Anti-Language-Drift Session-Instruction Injection

*A method that preserves a caller's IVR-selected language across a stateless
handoff into a realtime conversational voice LLM, by injecting an imperative
single-language session instruction that overrides the model's tendency to mirror
the language of conversation history.*

---

> ## 📌 Defensive Publication / Prior Art Notice
>
> **This repository is a defensive publication.** It is published to establish
> dated, citable **prior art** so that the techniques described herein remain
> **free to practice by anyone** and **cannot be monopolized by a later patent**.
>
> - **Publication date:** 2026-06-26
> - **Publisher:** Gus IT LLC (Florida, USA)
> - **Author:** Gustavo Assuncao, PhD
> - **Version:** 1.0
> - **Document type:** Technical Defensive Publication (public prior art)
> - **Classification:** Public
> - **License:** AGPL-3.0-or-later (copyleft) + a commercial license available from Gus IT LLC

![status](https://img.shields.io/badge/status-published-success)
![type](https://img.shields.io/badge/type-defensive--publication-blue)
![license](https://img.shields.io/badge/license-AGPL--3.0-blue)
![prior-art](https://img.shields.io/badge/prior--art-established%202026--06--26-orange)

---

## Abstract

A caller who selects "press 2 for French" in a DTMF interactive-voice-response
(IVR) menu and is then handed off to a realtime conversational voice LLM
frequently finds the AI agent answering in English — or drifting into the
language spoken in the most recent conversation turns. The cause is structural,
not a configuration bug: (1) the IVR subsystem and the realtime-voice subsystem
are **two disjoint processes** joined only by a **stateless HTTP redirect**, so
the selected language is not carried unless it is explicitly threaded through;
and (2) a realtime conversational LLM has a strong learned tendency to **mirror
the language of the conversation history / the caller's last utterance**, which
silently overrides any one-time greeting in the chosen language. This publication
discloses a two-part mechanism that fixes both causes: a **carrier** that records
the IVR-selected language at the moment of DTMF selection, keyed by caller
identity, and threads it across the stateless redirect (query parameter +
short-lived, single-consumption server-side map), and a **precedence-resolved
anti-drift session instruction** that is composed at realtime-session-open time
and injected into the model session — an *imperative, persistent* directive of
the form "speak ONLY in {language} for the entire conversation; do NOT switch even
if previous conversation history is in another language." The instruction is
distinguished from a one-shot greeting because it is **persistent** (part of the
session instructions, re-asserted, not consumed) and **explicitly anti-mirroring**
(it names the failure mode it suppresses). A four-source precedence resolver
(IVR selection → returning-caller memory → persona default → platform default)
selects the language to lock. The publication includes architecture, sequence,
state-machine and data-model diagrams, a clean-room Node.js reference
implementation that reduces the method to practice, a prior-art delta against the
closest references, and an enumerated list of inventive aspects. It is published
defensively to bar later patenting by others.

## Why this is published

The closest prior art (preserving call language across a diverted/transferred
call; IVR automatic language selection that sets a TTS voice; realtime
translation) is genuinely close, and a partner-level patentability screen rated
this subject matter low (≈ US 35 / DE 28) and recommended **defensive
publication, not filing**. The only arguably new element — an *imperative
anti-mirroring session instruction* spanning an IVR→realtime-LLM handoff — is a
short prompt directive that is easily designed around and not worth a patent, but
**is broadly useful** and should remain a freely-practiceable building block for
anyone building multilingual voice agents. Publishing a complete, enabling,
timestamped description as prior art makes the technique unavailable as novel
subject matter to a later filer. The accompanying source code is offered **open by
default under the AGPL-3.0 copyleft**, **with a commercial license available from
Gus IT LLC** for proprietary or closed-source use. AGPL-3.0 (via GPLv3 section 11)
also carries an express patent license. Together we (a) bar later patenting of the
technique, (b) give implementers a citable reference and a working starting point
under reciprocal copyleft, and (c) seed an eventual open-source reference
application (see [docs/OPEN-SOURCE-APP.md](docs/OPEN-SOURCE-APP.md)).

## Table of Contents

| Document | What it contains |
|----------|------------------|
| **[DEFENSIVE-PUBLICATION.md](DEFENSIVE-PUBLICATION.md)** | The full technical whitepaper: motivation, architecture, the carrier and the anti-drift instruction, precedence resolution, data model, worked example, threat model, evaluation methodology, and the enumerated inventive aspects. |
| [docs/PRIOR-ART.md](docs/PRIOR-ART.md) | Prior-art landscape, delta table, and honesty attestation. |
| [docs/FIGURES.md](docs/FIGURES.md) | All Mermaid figures with captions (Figure 1..N). |
| [docs/OPEN-SOURCE-APP.md](docs/OPEN-SOURCE-APP.md) | The planned open-source reference app and its deployment sketch. |
| [src/](src/) | Clean-room, illustrative reference implementation (Node.js). |
| [src/README.md](src/README.md) | How to run the reference implementation and self-check. |

## The published mechanism, in one paragraph

When a caller presses a digit selecting a language in the IVR, the IVR handler
records that language **keyed by the caller's phone number** in a short-lived
carrier map and also appends it as a `lang` query parameter to the stateless
redirect that hands the call to the realtime-voice subsystem. When the realtime
subsystem opens the model session it (a) recovers the language by a defined
**precedence** — IVR selection first, then returning-caller stored preference,
then the persona's default, then the platform default — consuming and deleting
the carrier entry so it cannot leak to a later call; and (b) composes and injects
into the session instructions an **imperative, persistent, anti-mirroring
single-language directive** that names and suppresses the model's history-mirroring
behavior. Because the directive lives in the durable session instructions (not in
a one-shot greeting), it survives subsequent turns and stops the drift.

## Planned open-source app

This repository is intended to grow into **one open-source reference application
per article**. The planned app — a self-contained "Anti-Drift Voice-Handoff
Sandbox" with a mock IVR, a carrier, a precedence resolver, and a mock realtime
session that shows the exact instruction injected — is described in
[docs/OPEN-SOURCE-APP.md](docs/OPEN-SOURCE-APP.md).

## License & Citation

Dual-licensed: **open by default under the GNU Affero General Public License v3.0
(AGPL-3.0-or-later)** — a copyleft license that requires anyone who modifies this
software and offers it as a network service to release their corresponding source —
**with a commercial license available from Gus IT LLC** for proprietary or
closed-source use. See LICENSE, COMMERCIAL-LICENSE.md, and NOTICE. AGPL-3.0 (via
GPLv3 section 11) also includes an **express patent license**, consistent with a
defensive open-source release.

To cite this disclosure:

> Assuncao, Gustavo. *IVR-to-Realtime Anti-Language-Drift Session-Instruction
> Injection.* Technical Defensive Publication, Version 1.0. Gus IT LLC, 2026-06-26.

---

*Gus IT LLC, Florida, USA — Technical Defensive Publication — 2026-06-26.*
