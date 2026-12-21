import { NextRequest, NextResponse } from "next/server";
import { conversationsStore } from "@/lib/store";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const convo = conversationsStore.get(id);
  if (!convo) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    id: convo.id,
    awb: convo.awb,
    reasonCode: convo.reasonCode,
    language: convo.language,
    status: convo.status,
    outcome: convo.outcome,
    estimatedCostInr: convo.estimatedCostInr,
    messages: convo.messages,
    timeline: convo.timeline,
    createdAt: convo.createdAt,
  });
}