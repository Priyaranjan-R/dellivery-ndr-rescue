import { NextRequest, NextResponse } from "next/server";
import { conversationsStore } from "@/lib/store";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? "";
  const language = searchParams.get("language") ?? "";
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  const all = Array.from(conversationsStore.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const filtered = all.filter((c) => {
    if (status && c.status !== status) return false;
    if (language && c.language !== language) return false;
    if (q && !c.awb.toLowerCase().includes(q) && !c.reasonCode.toLowerCase().includes(q)) return false;
    return true;
  });

  const contacted = all.length;
  const resolvedList = all.filter((c) => c.status === "resolved");
  const resolved = all.filter((c) => ["resolved", "rto", "opted_out"].includes(c.status)).length;
  const rescued = resolvedList.length;
  const totalCostInr = all.reduce((sum, c) => sum + c.estimatedCostInr, 0);

  const resolveTimesMin = all
    .filter((c) => ["resolved", "rto", "opted_out"].includes(c.status) && c.messages.length > 0)
    .map((c) => (new Date(c.messages[c.messages.length - 1].at).getTime() - new Date(c.createdAt).getTime()) / 60_000)
    .sort((a, b) => a - b);

  const medianResolveMin =
    resolveTimesMin.length === 0
      ? 0
      : resolveTimesMin.length % 2 === 1
      ? resolveTimesMin[Math.floor(resolveTimesMin.length / 2)]
      : (resolveTimesMin[resolveTimesMin.length / 2 - 1] + resolveTimesMin[resolveTimesMin.length / 2]) / 2;

  return NextResponse.json({
    metrics: {
      contacted,
      resolved,
      rescued,
      rescued_pct: contacted ? Number(((rescued / contacted) * 100).toFixed(1)) : 0,
      median_time_to_resolve_min: Number(medianResolveMin.toFixed(1)),
      cost_per_rescued_inr: rescued ? Number((totalCostInr / rescued).toFixed(2)) : 0,
    },
    conversations: filtered.map((c) => ({
      id: c.id,
      awb: c.awb,
      reasonCode: c.reasonCode,
      language: c.language,
      status: c.status,
      outcome: c.outcome,
      estimatedCostInr: c.estimatedCostInr,
      messageCount: c.messages.length,
      lastMessage: c.messages[c.messages.length - 1]?.text ?? "",
      createdAt: c.createdAt,
    })),
  });
}