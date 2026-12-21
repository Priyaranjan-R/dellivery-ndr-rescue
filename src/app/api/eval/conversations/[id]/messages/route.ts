import { NextRequest, NextResponse } from "next/server";
import { handleCustomerTurn } from "@/lib/agent";
import { maskPii } from "@/lib/pii";
import { conversationsStore } from "@/lib/store";
import { TmsClient } from "@/lib/tms-client";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (process.env.ENABLE_EVAL_HOOKS !== "true") {
    return NextResponse.json({ error: "Eval hooks disabled" }, { status: 403 });
  }

  const { id } = await context.params;
  const convo = conversationsStore.get(id);
  if (!convo) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const body = (await req.json()) as { text?: string };
  if (typeof body.text !== "string") {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const now = new Date().toISOString();
  convo.messages.push({
    role: "customer",
    text: body.text,
    masked: maskPii(body.text).masked,
    at: now,
  });

  // Never reply after STOP opt-out
  if (convo.status === "opted_out") {
    return NextResponse.json({ messages: [] });
  }

  const tms = new TmsClient({ apiKey: convo.tmsApiKey });
  const result = await handleCustomerTurn({
    awb: convo.awb,
    reasonCode: convo.reasonCode,
    currentLanguage: convo.language,
    history: convo.messages.slice(0, -1).map((m) => ({ role: m.role, text: m.text })),
    customerText: body.text,
    tms,
  });

  convo.language = result.language;
  convo.totalTokens += result.tokensUsed;
  convo.estimatedCostInr += result.estimatedCostInr;
  if (result.outcome) {
    convo.outcome = result.outcome;
    convo.status =
      result.outcome === "opted_out"
        ? "opted_out"
        : result.outcome === "rto_confirmed" || result.outcome === "abusive"
        ? "rto"
        : "resolved";
  }

  const replyAt = new Date().toISOString();
  convo.messages.push({
    role: "agent",
    text: result.reply,
    masked: maskPii(result.reply).masked,
    at: replyAt,
  });
  for (const ev of result.timelineEvents) {
    convo.timeline.push({ event_type: ev.event_type, summary: ev.summary, at: replyAt });
  }

  return NextResponse.json({
    messages: [{ text: result.reply }],
  });
}