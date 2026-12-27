import { NextRequest, NextResponse } from "next/server";
import { getConversation } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const convo = await getConversation(id);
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
