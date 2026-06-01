-- ==================================
-- STORE WEBHOOK EVENTS
-- ==================================

CREATE TABLE IF NOT EXISTS store_events (
    event_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    product_id TEXT NOT NULL,
    event_time_ms BIGINT NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_user ON store_events (user_id);

-- ==================================
-- ENTITLEMENT SOURCES
-- STORE / CARRIER / MARKETPLACE
-- ==================================

CREATE TABLE IF NOT EXISTS entitlement_sources (
    id SERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    source TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ,
    reason TEXT,
    last_event_time_ms BIGINT,
    -- locked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, source)
);

CREATE INDEX IF NOT EXISTS idx_entitlement_sources_user ON entitlement_sources (user_id);

CREATE INDEX IF NOT EXISTS idx_entitlement_sources_source ON entitlement_sources (source);

ALTER TABLE entitlement_sources
ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;
-- ==================================
-- CANONICAL ENTITLEMENT
-- ==================================

CREATE TABLE IF NOT EXISTS entitlements (
    user_id TEXT PRIMARY KEY,
    active BOOLEAN NOT NULL DEFAULT FALSE,
    source TEXT NOT NULL DEFAULT 'NONE',
    expires_at TIMESTAMPTZ,
    last_changed_at TIMESTAMPTZ NOT NULL,
    reason TEXT
);

-- ==================================
-- NOTIFICATIONS
-- ==================================

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    scheduled_for TIMESTAMPTZ NOT NULL,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, type, scheduled_for)
);

CREATE INDEX IF NOT EXISTS idx_notifications_due ON notifications (sent_at, scheduled_for);

-- ==================================
-- AUDIT LOG
-- Stretch Goal
-- ==================================

CREATE TABLE IF NOT EXISTS entitlement_audit (
    id SERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    triggering_event_id TEXT,
    source TEXT NOT NULL,
    prev_state JSONB,
    next_state JSONB,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_user ON entitlement_audit (user_id);