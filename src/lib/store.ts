import { pool } from "./db";
import type { SupportedLang } from "./agent";

export interface StoredMessage {
  role: "customer" | "agent" | "human_ops";
  text: string;
  masked: string;
  at: string;
}

export interface StoredTimelineEvent {
  event_type: string;
  summary: string;
  at: string;
}

export interface StoredConversation {
  id: string;
  awb: string;
  tmsApiKey: string;
  reasonCode: string;
  language: SupportedLang;
  status: "active" | "resolved" | "rto" | "opted_out" | "human_takeover";
  outcome: string | null;
  messages: StoredMessage[];
  timeline: StoredTimelineEvent[];
  totalTokens: number;
  estimatedCostInr: number;
  createdAt: string;
}

export async function createConversation(conv: {
  id: string;
  awb: string;
  tmsApiKey: string;
  reasonCode: string;
  language: SupportedLang;
  status?: StoredConversation["status"];
}): Promise<void> {
  await pool.query(
    `INSERT INTO conversations (id, awb, tms_api_key, reason_code, language, status)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [conv.id, conv.awb, conv.tmsApiKey, conv.reasonCode, conv.language, conv.status ?? "active"]
  );
}

export async function appendMessage(
  conversationId: string,
  msg: { role: "customer" | "agent" | "human_ops"; text: string; masked: string }
): Promise<void> {
  await pool.query(
    `INSERT INTO messages (conversation_id, role, text_raw, text_masked)
     VALUES ($1, $2, $3, $4)`,
    [conversationId, msg.role, msg.text, msg.masked]
  );
  await pool.query(`UPDATE conversations SET updated_at = NOW() WHERE id = $1`, [conversationId]);
}

export async function appendTimeline(
  awb: string,
  conversationId: string,
  eventType: string,
  summary: string,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  await pool.query(
    `INSERT INTO shipment_timeline (awb, conversation_id, event_type, summary, metadata)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [awb, conversationId, eventType, summary, JSON.stringify(metadata)]
  );
}

export async function updateConversation(
  id: string,
  patch: Partial<{
    language: SupportedLang;
    status: StoredConversation["status"];
    outcome: string | null;
    totalTokens: number;
    estimatedCostInr: number;
    optedOut: boolean;
    humanTakeover: boolean;
    resolvedAt: string | null;
  }>
): Promise<void> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (patch.language !== undefined) { fields.push(`language = $${idx++}`); values.push(patch.language); }
  if (patch.status !== undefined) { fields.push(`status = $${idx++}`); values.push(patch.status); }
  if (patch.outcome !== undefined) { fields.push(`outcome = $${idx++}`); values.push(patch.outcome); }
  if (patch.totalTokens !== undefined) { fields.push(`total_tokens = $${idx++}`); values.push(patch.totalTokens); }
  if (patch.estimatedCostInr !== undefined) { fields.push(`estimated_cost_inr = $${idx++}`); values.push(patch.estimatedCostInr); }
  if (patch.optedOut !== undefined) { fields.push(`opted_out = $${idx++}`); values.push(patch.optedOut); }
  if (patch.humanTakeover !== undefined) { fields.push(`human_takeover = $${idx++}`); values.push(patch.humanTakeover); }
  if (patch.resolvedAt !== undefined) { fields.push(`resolved_at = $${idx++}`); values.push(patch.resolvedAt); }

  if (fields.length === 0) return;
  fields.push(`updated_at = NOW()`);
  values.push(id);

  await pool.query(`UPDATE conversations SET ${fields.join(", ")} WHERE id = $${idx}`, values);
}

export async function getConversation(id: string): Promise<StoredConversation | null> {
  const { rows } = await pool.query(`SELECT * FROM conversations WHERE id = $1`, [id]);
  if (rows.length === 0) return null;
  const r = rows[0];

  const [msgRes, tlRes] = await Promise.all([
    pool.query(
      `SELECT role, text_raw, text_masked, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC`,
      [id]
    ),
    pool.query(
      `SELECT event_type, summary, created_at FROM shipment_timeline WHERE conversation_id = $1 ORDER BY created_at ASC`,
      [id]
    ),
  ]);

  return {
    id: r.id,
    awb: r.awb,
    tmsApiKey: r.tms_api_key ?? "",
    reasonCode: r.reason_code,
    language: r.language as SupportedLang,
    status: r.status as StoredConversation["status"],
    outcome: r.outcome,
    totalTokens: Number(r.total_tokens ?? 0),
    estimatedCostInr: Number(r.estimated_cost_inr ?? 0),
    createdAt: new Date(r.created_at).toISOString(),
    messages: msgRes.rows.map((m) => ({
      role: m.role,
      text: m.text_raw,
      masked: m.text_masked,
      at: new Date(m.created_at).toISOString(),
    })),
    timeline: tlRes.rows.map((t) => ({
      event_type: t.event_type,
      summary: t.summary,
      at: new Date(t.created_at).toISOString(),
    })),
  };
}

export async function listConversations(status?: string): Promise<StoredConversation[]> {
  const { rows } = status
    ? await pool.query(`SELECT id FROM conversations WHERE status = $1 ORDER BY created_at DESC`, [status])
    : await pool.query(`SELECT id FROM conversations ORDER BY created_at DESC`);

  const results = await Promise.all(rows.map((r) => getConversation(r.id)));
  return results.filter((c): c is StoredConversation => c !== null);
}
