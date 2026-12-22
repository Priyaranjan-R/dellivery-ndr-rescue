import { NextRequest, NextResponse } from "next/server";
import { maskPii } from "@/lib/pii";
import { getConversation, appendMessage, appendTimeline, updateConversation } from "@/lib/store";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const convo = await getConversation(id);
  if (!convo) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = (await req.json()) as { action?: "takeover" | "release" | "reply"; text?: string };

  if (body.action === "takeover") {
    await updateConversation(id, { status: "human_takeover", humanTakeover: true });
    await appendTimeline(convo.awb, id, "human_takeover", "Ops agent took over conversation");
  } else if (body.action === "release") {
    await updateConversation(id, { status: "active", humanTakeover: false });
    await appendTimeline(convo.awb, id, "human_released", "Returned conversation to AI agent");
  } else if (body.action === "reply" && body.text?.trim()) {
    const clean = body.text.trim();
    await updateConversation(id, { status: "human_takeover", humanTakeover: true });
    await appendMessage(id, { role: "human_ops", text: clean, masked: maskPii(clean).masked });
    await appendTimeline(convo.awb, id, "human_reply", "Human ops sent message");
  } else {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const updated = await getConversation(id);
  return NextResponse.json({
    status: updated?.status ?? convo.status,
    messages: updated?.messages ?? convo.messages,
    timeline: updated?.timeline ?? convo.timeline,
  });
}
