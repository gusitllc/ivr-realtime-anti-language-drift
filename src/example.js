'use strict';

/**
 * Worked example + self-check for the anti-language-drift handoff engine.
 *
 * Mirrors Section 10 of DEFENSIVE-PUBLICATION.md. Simulates a DTMF selection,
 * a stateless redirect, and a realtime session open, and asserts: carry across
 * the stateless boundary, single-consumption, four-source precedence, fail-safe
 * default, and the presence of BOTH the imperative single-language clause and
 * the explicit anti-mirroring clause in the injected instruction.
 *
 * Run:  node src/example.js
 * Exit code 0 = all assertions passed. AGPL-3.0-or-later or a commercial license
 * from Gus IT LLC. Copyright 2026 Gus IT LLC.
 */

const { createHandoff } = require('./anti-drift');

let passed = 0, failed = 0;
function check(label, got, want) {
  const ok = got === want;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`);
  ok ? passed++ : failed++;
}

const CALLER = '+15551234567';
const eng = createHandoff({ platformDefault: 'English', carrierTtlMs: 0 });

// A returning caller whose stored preference is German.
eng.rememberPreference(CALLER, 'German');

// -- Scenario A: explicit IVR French beats stored German -------------------
eng.recordSelection(CALLER, 'fr');              // IVR digit -> French (R1)
const a = eng.openSession(CALLER, 'fr', { personaDefault: 'English' });
check('A1 IVR French beats stored German', a.effectiveLanguage, 'French');
check('A2 instruction has imperative single-language clause',
  /speak ONLY in French/.test(a.instructions), true);
check('A3 instruction has anti-mirroring clause',
  /Do NOT switch languages even if previous conversation history/.test(a.instructions), true);
check('A4 instruction notes the IVR selection',
  /selected French from the IVR menu/.test(a.instructions), true);

// -- Scenario C: single-consumption prevents stale leakage (R3) ------------
// Immediately re-open with NO new selection: the French entry was consumed,
// so precedence must fall through to stored German, NOT stale French.
const c = eng.openSession(CALLER, null, { personaDefault: 'English' });
check('C1 second call falls to stored German (no stale French)',
  c.effectiveLanguage, 'German');
check('C2 second call instruction is NOT from IVR', c.fromIvr, false);

// -- Scenario B: returning caller, no selection -> memory wins -------------
const b = eng.openSession(CALLER, null, { personaDefault: 'English' });
check('B1 no selection -> stored German', b.effectiveLanguage, 'German');

// -- Scenario D: brand-new caller, nothing stored -> platform default ------
const d = eng.openSession('+19998887777', null, { personaDefault: null });
check('D1 no IVR/memory/persona -> platform default English',
  d.effectiveLanguage, 'English');
check('D2 persona default used when no IVR/memory',
  eng.openSession('+10000000000', null, { personaDefault: 'Portuguese' }).effectiveLanguage,
  'Portuguese');

// -- Scenario E: carrier loss -> query-param fallback carries selection ----
// No recordSelection() call (simulating server-side map lost on restart);
// the redirect query param still delivers French.
const e = eng.openSession('+12223334444', 'fr', { personaDefault: 'English' });
check('E1 carrier loss -> query-param fallback yields French',
  e.effectiveLanguage, 'French');

// -- Scenario F: instruction merges with (does not replace) persona text ---
const f = eng.injectInto('You are Sofia, a support agent.', 'French', true);
check('F1 persona instructions preserved', /You are Sofia/.test(f), true);
check('F2 directive appended', /speak ONLY in French/.test(f), true);

// -- Scenario G: TTL eviction treats a stale carrier entry as absent (R13) --
let clock = new Date('2026-06-26T12:00:00Z');
const ttlEng = createHandoff({ platformDefault: 'English', carrierTtlMs: 60000,
  now: () => clock });
ttlEng.recordSelection('+15550001111', 'de');
clock = new Date('2026-06-26T12:05:00Z');   // 5 min later, past 60s TTL
const g = ttlEng.openSession('+15550001111', null, { personaDefault: 'English' });
check('G1 expired carrier entry ignored -> platform default',
  g.effectiveLanguage, 'English');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
