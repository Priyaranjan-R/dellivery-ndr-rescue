CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS brand_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name TEXT UNIQUE NOT NULL,
  tone TEXT NOT NULL DEFAULT 'polite_helpful',
  allowed_actions JSONB NOT NULL DEFAULT '["reattempt","address","prepaid","rto"]'::jsonb,
  languages JSONB NOT NULL DEFAULT '["en","hi","hinglish","ta"]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  awb TEXT NOT NULL,
  tms_api_key TEXT, -- encrypted/restricted in prod; stored per-session for eval hooks
  brand_id UUID REFERENCES brand_configs(id),
  reason_code TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'active', -- active | resolved | rto | opted_out | human_takeover
  outcome TEXT,                          -- reattempt_scheduled | address_updated | prepaid_switched | rto_confirmed | refused | abusive | opted_out
  outcome_payload JSONB,
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  opted_out BOOLEAN NOT NULL DEFAULT FALSE,
  human_takeover BOOLEAN NOT NULL DEFAULT FALSE,
  total_tokens INT NOT NULL DEFAULT 0,
  estimated_cost_inr NUMERIC(10,4) NOT NULL DEFAULT 0,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversations_awb ON conversations(awb);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('customer', 'agent', 'human_ops', 'system')),
  text_raw TEXT NOT NULL,
  text_masked TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS shipment_timeline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  awb TEXT NOT NULL,
  conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL, -- ndr_received | message_sent | message_received | reminder_sent | write_back_ok | write_back_dedup | write_back_err | opted_out | human_takeover
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_timeline_awb ON shipment_timeline(awb, created_at);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY,
  awb TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL, -- pending | succeeded | failed
  response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);