'use strict';

/**
 * IVR-to-Realtime Anti-Language-Drift — clean-room, illustrative reference code.
 *
 * Defensive-publication companion code. Demonstrates the disclosed method:
 *   - record a DTMF-selected language at selection time, keyed by caller id
 *   - carry it across a STATELESS boundary (caller-keyed map + redirect param)
 *   - SINGLE-CONSUMPTION: read once at session open, then delete
 *   - four-source PRECEDENCE resolution (IVR -> memory -> persona -> platform)
 *   - compose an IMPERATIVE, PERSISTENT, ANTI-MIRRORING single-language instruction
 *
 * This is original, dependency-free, illustrative code -- NOT production code.
 * No telephony, no real LLM session, no persistence. Dual-licensed
 * AGPL-3.0-or-later or a commercial license from Gus IT LLC.
 * Copyright 2026 Gus IT LLC (Florida, USA).
 */

/** Default human-readable names for BCP-47-ish language codes. Configurable. */
const DEFAULT_LANGUAGE_NAMES = {
  en: 'English', fr: 'French', de: 'German', pt: 'Portuguese',
  es: 'Spanish', it: 'Italian', ja: 'Japanese', zh: 'Chinese',
  ko: 'Korean', ar: 'Arabic',
};

class HandoffEngine {
  constructor(opts = {}) {
    this.platformDefault = opts.platformDefault || 'English';
    this.languageNames = opts.languageNames || DEFAULT_LANGUAGE_NAMES;
    this.carrierTtlMs = opts.carrierTtlMs || 0;        // 0 = no TTL eviction
    this.now = opts.now || (() => new Date());
    this.carrier = new Map();   // callerId -> { lang, recordedAt }
    this.memory = new Map();     // callerId -> { preferredLanguage }
  }

  /** Map a raw code or name to a display name (e.g. 'fr' -> 'French'). */
  displayName(codeOrName) {
    if (!codeOrName) return null;
    return this.languageNames[codeOrName] || codeOrName;
  }

  // -- Subsystem I: record the DTMF selection at selection time (R1) ----------
  recordSelection(callerId, langCode) {
    this.carrier.set(callerId, { lang: langCode, recordedAt: this.now().getTime() });
  }

  // -- Carry across the stateless boundary: read-once-then-delete (R2, R3, R8) -
  // queryLang is the redundant redirect parameter; it covers carrier loss.
  consume(callerId, queryLang) {
    let entry = this.carrier.get(callerId) || null;
    if (entry && this.carrierTtlMs > 0 &&
        this.now().getTime() - entry.recordedAt > this.carrierTtlMs) {
      entry = null;                              // expired -> treat as absent
    }
    this.carrier.delete(callerId);               // SINGLE-CONSUMPTION (R3)
    return (entry && entry.lang) || queryLang || null;
  }

  // -- Four-source precedence resolution (R4, R9, R10) -----------------------
  resolveLanguage({ ivrLang, memoryLang, personaDefault }) {
    // 1. explicit IVR selection wins (unless it is merely the platform default)
    const ivrName = this.displayName(ivrLang);
    if (ivrName && ivrName !== this.platformDefault) return ivrName;
    // 2. returning-caller stored preference
    if (memoryLang) return this.displayName(memoryLang);
    // 3. answering persona default
    if (personaDefault) return this.displayName(personaDefault);
    // 4. platform default (fail-safe)
    return this.platformDefault;
  }

  // -- The characterizing feature: anti-drift instruction (R5, R6, R7) -------
  composeInstruction(languageName, fromIvr) {
    let s = `LANGUAGE: You MUST speak ONLY in ${languageName} for this entire conversation.`;
    if (fromIvr) s += ` The caller selected ${languageName} from the IVR menu.`;
    // Anti-mirroring clause: names and suppresses the failure mode (R6).
    s += ' Do NOT switch languages even if previous conversation history is in another language.';
    return s;
  }

  /**
   * Merge the anti-drift directive into the durable session instructions (R7),
   * co-existing with any persona instructions (does not replace them).
   */
  injectInto(existingInstructions, languageName, fromIvr) {
    const directive = this.composeInstruction(languageName, fromIvr);
    const base = existingInstructions ? String(existingInstructions) + '\n\n' : '';
    return base + directive;
  }

  /**
   * End-to-end session open: recover the carried selection, consume it once,
   * resolve by precedence, and produce the durable instruction set.
   */
  openSession(callerId, queryLang, { personaInstructions, personaDefault } = {}) {
    const ivrLang = this.consume(callerId, queryLang);
    const memEntry = this.memory.get(callerId);
    const effective = this.resolveLanguage({
      ivrLang,
      memoryLang: memEntry ? memEntry.preferredLanguage : null,
      personaDefault,
    });
    const instructions = this.injectInto(personaInstructions, effective, !!ivrLang);
    return { effectiveLanguage: effective, fromIvr: !!ivrLang, instructions };
  }

  // -- Update the returning-caller preference after the call (R9) -------------
  rememberPreference(callerId, languageName) {
    const prev = this.memory.get(callerId) || {};
    this.memory.set(callerId, { ...prev, preferredLanguage: languageName });
  }
}

function createHandoff(opts) { return new HandoffEngine(opts); }

module.exports = {
  createHandoff, HandoffEngine, DEFAULT_LANGUAGE_NAMES,
};
