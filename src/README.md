# Reference Implementation

*Clean-room, illustrative code for the method described in
[../DEFENSIVE-PUBLICATION.md](../DEFENSIVE-PUBLICATION.md).*

> **This is illustrative, not production, code.** It is original clean-room work
> written to demonstrate the disclosed mechanism and to **reduce the invention to
> practice** for the defensive publication. It has no telephony integration, no
> real LLM session, no persistence, and copies no proprietary source. It is
> dependency-free and runs on plain Node.js. Dual-licensed AGPL-3.0-or-later
> (copyleft) or a commercial license from Gus IT LLC; (c) 2026 Gus IT LLC.

## Files

| File | What it is |
|------|-----------|
| `anti-drift.js` | The engine: caller-keyed **single-consumption** language carrier, four-source **precedence** resolver, and the **imperative, persistent, anti-mirroring** instruction composer/injector. Contains no telephony or LLM-vendor symbol -- the method is the point. |
| `example.js` | A runnable worked example mirroring Section 10 of the whitepaper. Simulates a DTMF selection, a stateless redirect, and a session open; asserts carry, single-consumption (no stale leakage), four-source precedence, fail-safe default, query-param fallback on carrier loss, persona-instruction merge, and TTL eviction. |
| `schema.sql` | The relational data model (Section 8), PostgreSQL dialect. |

## Requirements

- Node.js 16+ (no npm dependencies).

## Run the self-check

```bash
node src/example.js
```

Expected: a list of `PASS` lines and a final `N passed, 0 failed`. Exit code `0`
indicates every assertion held; non-zero indicates a regression.

## What the self-check demonstrates (mapped to requirements)

| Demonstration | Requirement / Aspect |
|---------------|----------------------|
| A DTMF selection is recorded keyed by caller id and carried across a (simulated) stateless boundary. | R1, R2, R8 |
| The carrier entry is **read once then deleted**; a second open does not see the stale selection. | R3, Aspect 3 |
| Four-source **precedence** (IVR -> memory -> persona -> platform); explicit IVR selection wins. | R4, R9, Aspects 4-5 |
| **Fail-safe** to the platform default when nothing is found. | R10, Aspect 11 |
| Query-parameter **fallback** delivers the selection when the server-side map is lost. | R2, R8, Aspect 2 |
| The injected instruction contains the **imperative single-language** clause **and** the explicit **anti-mirroring** clause, and is **merged** with (not replacing) persona instructions. | R5, R6, R7, Aspects 6-7, 14 |
| Optional **TTL** eviction treats a stale carrier entry as absent. | Aspect 13 |

## Embedding in an app

`anti-drift.js` exports `createHandoff(opts)`; wrap it in any HTTP/telephony layer
to build the reference app described in
[../docs/OPEN-SOURCE-APP.md](../docs/OPEN-SOURCE-APP.md). `createHandoff` accepts
`{ platformDefault, languageNames, carrierTtlMs, now }` -- the `now` injector makes
TTL/expiry deterministic in tests.
