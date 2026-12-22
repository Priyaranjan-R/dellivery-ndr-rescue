import { NextRequest, NextResponse } from "next/server";
import { handleCustomerTurn } from "@/lib/agent";
import { maskPii } from "@/lib/pii";
import { getConversation, appendMessage, appendTimeline, updateConversation } from "@/lib/store";
import { TmsClient } from "@/lib/tms-client";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (process.env.ENABLE_EVAL_HOOKS !== "true") {
    return NextResponse.json({ error: "Eval hooks disabled" }, { status: 403 });
  }

  const { id } = await context.params;
  const convo = await getConversation(id);
  if (!convo) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const body = (await req.json()) as { text?: string };
  if (typeof body.text !== "string") {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  await appendMessage(id, {
    role: "customer",
    text: body.text,
    masked: maskPii(body.text).masked,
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
    history: convo.messages.map((m) => ({ role: m.role, text: m.text })),
    customerText: body.text,
    tms,
  });

  const nextStatus = result.outcome
    ? result.outcome === "opted_out"
      ? "opted_out"
      : result.outcome === "rto_confirmed" || result.outcome === "abusive"
      ? "rto"
      : "resolved"
    : undefined;

  await updateConversation(id, {
    language: result.language,
    totalTokens: convo.totalTokens + result.tokensUsed,
    estimatedCostInr: convo.estimatedCostInr + result.estimatedCostInr,
    ...(result.outcome
      ? {
          outcome: result.outcome,
          status: nextStatus,
          optedOut: result.outcome === "opted_out",
          resolvedAt: new Date().toISOString(),
        }
      : {}),
  });

  await appendMessage(id, {
    role: "agent",
    text: result.reply,
    masked: maskPii(result.reply).masked,
  });

  for (const ev of result.timelineEvents) {
    await appendTimeline(convo.awb, id, ev.event_type, ev.summary);
  }

  return NextResponse.json({
    messages: [{ text: result.reply }],
  });
}
