-- IVR-to-Realtime Anti-Language-Drift -- relational data model (Section 8).
-- PostgreSQL dialect. Clean-room, illustrative; no proprietary identifiers.
-- Dual-licensed AGPL-3.0-or-later or a commercial license from Gus IT LLC.
-- Copyright 2026 Gus IT LLC (Florida, USA).

-- Returning-caller memory: provides precedence step 2 (R9), updated post-call.
CREATE TABLE IF NOT EXISTS caller_memory (
    phone               TEXT PRIMARY KEY,
    first_name          TEXT,
    last_name           TEXT,
    preferred_language  TEXT,            -- display name, e.g. 'French'
    last_persona        TEXT,
    last_summary        TEXT,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Language carrier: logically ephemeral (often an in-memory map). The table
-- form is shown for completeness. caller_id PK + delete-on-consume satisfies
-- single-consumption (R3); expires_at is an optional defensive TTL (aspect 13).
CREATE TABLE IF NOT EXISTS language_carrier (
    caller_id           TEXT PRIMARY KEY,
    selected_language   TEXT NOT NULL,   -- raw code, e.g. 'fr'
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at          TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS language_carrier_expires_idx
    ON language_carrier (expires_at);

-- Call log: records BOTH the selected and the effective language for audit
-- and for measuring the drift rate across calls (aspect 15).
CREATE TABLE IF NOT EXISTS call_log (
    call_sid            TEXT PRIMARY KEY,
    caller_id           TEXT NOT NULL,
    menu_key            TEXT,
    digit_pressed       TEXT,
    selected_language   TEXT,            -- what the caller chose at the IVR
    effective_language  TEXT,            -- what the precedence resolver locked
    routed_persona      TEXT,
    at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS call_log_caller_idx ON call_log (caller_id);
