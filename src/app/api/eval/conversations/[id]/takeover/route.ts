import { NextRequest, NextResponse } from "next/server";
import { maskPii } from "@/lib/pii";
import { conversationsStore } from "@/lib/store";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const convo = conversationsStore.get(id);
  if (!convo) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = (await req.json()) as { action?: "takeover" | "release" | "reply"; text?: string };
  const now = new Date().toISOString();

  if (body.action === "takeover") {
    convo.status = "human_takeover";
    convo.timeline.push({ event_type: "human_takeover", summary: "Ops agent took over conversation", at: now });
  } else if (body.action === "release") {
    convo.status = "active";
    convo.timeline.push({ event_type: "human_released", summary: "Returned conversation to AI agent", at: now });
  } else if (body.action === "reply" && body.text?.trim()) {
    const clean = body.text.trim();
    convo.status = "human_takeover";
    convo.messages.push({ role: "human_ops", text: clean, masked: maskPii(clean).masked, at: now });
    convo.timeline.push({ event_type: "human_reply", summary: "Human ops sent message", at: now });
  } else {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  return NextResponse.json({ status: convo.status, messages: convo.messages, timeline: convo.timeline });
}