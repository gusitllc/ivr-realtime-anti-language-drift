# Prior-Art Landscape

*Companion to [../DEFENSIVE-PUBLICATION.md](../DEFENSIVE-PUBLICATION.md). This file
expands §4–§5 and Appendix A of the whitepaper.*

---

## 1. Purpose

This document situates the disclosed method against the existing art so that a
reader (architect, examiner, or auditor) can quickly see **what is already known**,
**what the closest sources lack**, and **what this disclosure adds**. It is
published to make the disclosed combination unavailable as novel subject matter to
a later filer. Reference numbers were retrieved during a screening-grade
prior-art search on 2026-06-26 (Google Patents; USPTO Patent Public Search,
ppubs.uspto.gov).

## 2. Well-trodden ground (treat as known art)

| Area | Representative sources | Established idea |
|------|------------------------|------------------|
| Preserving call language across a transfer | **US 9,667,785 B2** ([Google Patents](https://patents.google.com/patent/US9667785B2/en)) | Carrying a previously-established **call language** across a **diverted/transferred** call so the next leg continues in the same language. |
| IVR automatic/explicit language selection | **US 9,401,993 B1** ([Google Patents](https://patents.google.com/patent/US9401993B1/en)); **US 9,654,631 B2** ([Google Patents](https://patents.google.com/patent/US9654631B2/en)) | A caller's IVR language selection used to **route** the call and to choose **prompts / a TTS voice** in that language. |
| Real-time translation | **US 12,293,161 B2** ([Google Patents](https://patents.google.com/patent/US12293161B2/en)) | Making a conversation cross-lingual by **translating** between languages in real time. |
| Realtime-LLM session configuration | Vendor realtime-voice APIs (session-instruction configuration; turn detection) | A realtime conversational model whose behavior is set by **session instructions** applied at session open. |
| Locale passing across redirects | Generic web practice (query-string parameters) | Threading a parameter such as a locale across an HTTP redirect. |

## 3. Candidate-novel synthesis (the disclosed combination)

None of the above, individually or in their documented combinations, provides all
of the following together:

1. **Carrying a DTMF selection across a stateless boundary** between a DTMF IVR and
   a realtime **generative** model, using a **caller-keyed, single-consumption**
   carrier (read-once-then-delete) corroborated by a redirect parameter.
2. An **imperative, persistent, anti-mirroring single-language session
   instruction** that **explicitly names** the model's history-mirroring failure
   mode and lives in the **durable session instructions** (not a one-shot
   greeting).
3. A **four-source precedence** (IVR selection → returning-caller memory → persona
   default → platform default) feeding the lock, with the explicit IVR selection
   dominating.

## 4. Prior-art delta table

| Prior source | What it has | What it LACKS | What THIS adds |
|--------------|-------------|---------------|----------------|
| **US 9,667,785** (call language across diverted calls) | Carries an established call language across a **transfer/diversion** between like telephony legs. | A handoff between **two disjoint subsystems** (DTMF IVR → realtime **generative LLM**) over a **stateless** boundary; an instruction that fights a model's **mirroring** tendency. | Caller-keyed, single-consumption carry across a stateless IVR→realtime-LLM boundary **plus** the anti-mirroring persistent instruction. |
| **US 9,401,993 / US 9,654,631** (IVR language selection) | Caller selects a language at the IVR; used to **route** and to pick **IVR prompts / TTS voice**. | Use of the selection to **bind a downstream realtime generative model** to one language against history-mirroring. | The selection is threaded **beyond the IVR** into a realtime model session and **locked** there by directive. |
| **US 12,293,161** (real-time translation) | Cross-lingual conversation by **translating**. | Honoring an **explicit single-language selection** by **constraining one model to one language** (no translation). | A *lock*, not a translation: one model, one selected language, no switching. |
| **Realtime-voice session config** | Injects **session instructions** at open; turn detection. | The specific **anti-mirroring** clause and the **cross-subsystem carry** feeding it. | Names + suppresses the mirroring failure mode in a **persistent** instruction fed by an upstream IVR selection. |
| **Query-string locale passing** | Threads a parameter across a redirect. | Caller-keyed **single-consumption** server-side backing; precedence; the anti-drift instruction. | A consumable caller-keyed carrier + precedence + the locking instruction. |

## 5. The characterizing delta

In every prior system the language is either (i) carried across **like telephony
legs** (US 9,667,785), (ii) selected at the IVR for **routing/voice** (US
9,401,993 / US 9,654,631), or (iii) handled by **translation** (US 12,293,161).
**None** carries a DTMF selection across a **stateless boundary** into a realtime
**generative** model and then **locks** that model to the selected language with an
**imperative, persistent, anti-mirroring** instruction. That combination is the
disclosed point.

## 6. Patentability posture (why defensive publication)

A partner-level patentability screen (2026-06-26) rated this subject matter
approximately **US 35/100** and **DE/EPO 28/100**, finding it **near-anticipated**:
US 9,667,785 already preserves call language across diverted calls and the
IVR-language-selection family covers IVR selection. The screen concluded that only
the realtime-LLM **anti-mirroring instruction** is arguably new, that it is a
**short prompt directive easily designed around**, and that the appropriate
posture is **defensive publication, do not file** (draft narrowly if published at
all). This repository implements that recommendation: a complete, enabling,
timestamped disclosure that bars later patenting of the combination by others.

## 7. Honesty attestation

The searches and comparisons in this document and in the whitepaper are
**directional, not exhaustive**, and reflect a **screening-grade** search (Google
Patents + USPTO Public Search; no IP.com / USPTO-ODP gated databases were queried).
No formal freedom-to-operate analysis or professional novelty/prior-art search was
commissioned for this publication. Reference numbers cited are real and were
retrieved during the 2026-06-26 review. Source characterizations reflect the
authors' understanding as of the publication date and may be incomplete. Nothing
here is a legal opinion. The purpose is to place a clear, dated, enabling technical
description in the public domain — not to assert or deny the validity of any patent
claim, ours or anyone else's.
