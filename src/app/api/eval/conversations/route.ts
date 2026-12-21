import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { buildOpeningMessage, SupportedLang } from "@/lib/agent";
import { TmsClient } from "@/lib/tms-client";
import { conversationsStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  if (process.env.ENABLE_EVAL_HOOKS !== "true") {
    return NextResponse.json({ error: "Eval hooks disabled" }, { status: 403 });
  }

  const body = (await req.json()) as { awb?: string; tms_api_key?: string };
  if (!body.awb || !body.tms_api_key) {
    return NextResponse.json({ error: "awb and tms_api_key are required" }, { status: 400 });
  }

  const tms = new TmsClient({ apiKey: body.tms_api_key });
  const ndr = await tms.getNdrByAwb(body.awb);
  const reasonCode = String(ndr?.reason_code ?? "customer_unreachable");
  const rawLang = String(ndr?.language ?? "en").toLowerCase();
  const language: SupportedLang =
    rawLang.startsWith("ta") ? "ta" : rawLang === "hinglish" ? "hinglish" : rawLang.startsWith("hi") ? "hi" : "en";
  const customerName = typeof ndr?.customer_name === "string" ? ndr.customer_name : undefined;

  const opening = buildOpeningMessage(reasonCode, language, customerName);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  conversationsStore.set(id, {
    id,
    awb: body.awb,
    tmsApiKey: body.tms_api_key,
    reasonCode,
    language,
    status: "active",
    outcome: null,
    messages: [{ role: "agent", text: opening, masked: opening, at: now }],
    timeline: [
      { event_type: "ndr_received", summary: `NDR fetched (${reasonCode})`, at: now },
      { event_type: "message_sent", summary: `Opening message sent (${language})`, at: now },
    ],
    totalTokens: 0,
    estimatedCostInr: 0,
    createdAt: now,
  });

  return NextResponse.json({
    conversation_id: id,
    messages: [{ text: opening }],
  });
}
