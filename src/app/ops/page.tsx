"use client";

import { useEffect, useState } from "react";

type Summary = {
  id: string;
  awb: string;
  reasonCode: string;
  language: string;
  status: string;
  outcome: string | null;
  estimatedCostInr: number;
  lastMessage: string;
  createdAt: string;
};

type Metrics = {
  contacted: number;
  resolved: number;
  rescued: number;
  rescued_pct: number;
  median_time_to_resolve_min: number;
  cost_per_rescued_inr: number;
};

type Detail = {
  id: string;
  awb: string;
  reasonCode: string;
  language: string;
  status: string;
  outcome: string | null;
  messages: Array<{ role: string; text: string; masked: string; at: string }>;
  timeline: Array<{ event_type: string; summary: string; at: string }>;
};

export default function OpsConsolePage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [list, setList] = useState<Summary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [langFilter, setLangFilter] = useState("");
  const [query, setQuery] = useState("");
  const [showMasked, setShowMasked] = useState(false);
  const [replyText, setReplyText] = useState("");

  async function loadList() {
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (langFilter) qs.set("language", langFilter);
    if (query) qs.set("q", query);
    const res = await fetch(`/api/ops/conversations?${qs.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    setMetrics(data.metrics);
    setList(data.conversations);
    if (!selectedId && data.conversations.length > 0) setSelectedId(data.conversations[0].id);
  }

  async function loadDetail(id: string) {
    const res = await fetch(`/api/ops/conversations/${id}`);
    if (!res.ok) return;
    setDetail(await res.json());
  }

  useEffect(() => {
    loadList();
    const t = setInterval(loadList, 5000);
    return () => clearInterval(t);
  }, [statusFilter, langFilter, query]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId]);

  async function sendTakeover(action: "takeover" | "release" | "reply") {
    if (!selectedId) return;
    if (action === "reply" && !replyText.trim()) return;
    await fetch(`/api/ops/conversations/${selectedId}/takeover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, text: action === "reply" ? replyText : undefined }),
    });
    if (action === "reply") setReplyText("");
    await Promise.all([loadDetail(selectedId), loadList()]);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dellivery NDR Rescue — Ops Console</h1>
          <p className="text-sm text-slate-600">Live WhatsApp rescue queue, human takeover, and per-shipment timeline</p>
        </div>
        <button onClick={loadList} className="px-3 py-1.5 text-sm rounded bg-slate-900 text-white">
          Refresh
        </button>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Contacted", value: metrics?.contacted ?? 0 },
          { label: "Resolved", value: metrics?.resolved ?? 0 },
          { label: "Rescued %", value: `${metrics?.rescued_pct ?? 0}%` },
          { label: "Median TTR", value: `${metrics?.median_time_to_resolve_min ?? 0}m` },
          { label: "Cost / Rescued", value: `₹${metrics?.cost_per_rescued_inr ?? 0}` },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 uppercase">{k.label}</div>
            <div className="text-2xl font-semibold mt-1">{k.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search AWB or reason..."
          className="px-3 py-1.5 text-sm border rounded bg-white"
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 text-sm border rounded bg-white">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="resolved">Resolved (Rescued)</option>
          <option value="rto">RTO / Closed</option>
          <option value="opted_out">Opted Out</option>
          <option value="human_takeover">Human Takeover</option>
        </select>
        <select value={langFilter} onChange={(e) => setLangFilter(e.target.value)} className="px-3 py-1.5 text-sm border rounded bg-white">
          <option value="">All languages</option>
          <option value="en">English</option>
          <option value="hinglish">Hinglish</option>
          <option value="hi">Hindi</option>
          <option value="ta">Tamil</option>
        </select>
      </div>

      {/* Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Conversation List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y max-h-[65vh] overflow-y-auto">
          {list.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No conversations yet. Start one via the chat UI or /api/eval/conversations.</div>
          ) : (
            list.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left p-3 hover:bg-slate-50 ${selectedId === c.id ? "bg-indigo-50" : ""}`}
              >
                <div className="flex justify-between text-sm font-medium">
                  <span>{c.awb}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100">{c.status}</span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {c.reasonCode} · {c.language} {c.outcome ? `· ${c.outcome}` : ""}
                </div>
                <div className="text-xs text-slate-600 truncate mt-1">{c.lastMessage}</div>
              </button>
            ))
          )}
        </div>

        {/* Thread + Controls */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg flex flex-col max-h-[65vh]">
          {detail ? (
            <>
              <div className="p-3 border-b flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">{detail.awb}</div>
                  <div className="text-xs text-slate-500">{detail.reasonCode} · {detail.status}</div>
                </div>
                <div className="flex gap-2">
                  <label className="flex items-center gap-1 text-xs text-slate-600">
                    <input type="checkbox" checked={showMasked} onChange={(e) => setShowMasked(e.target.checked)} />
                    Masked
                  </label>
                  {detail.status === "human_takeover" ? (
                    <button onClick={() => sendTakeover("release")} className="px-2.5 py-1 text-xs rounded border">
                      Release to AI
                    </button>
                  ) : (
                    <button onClick={() => sendTakeover("takeover")} className="px-2.5 py-1 text-xs rounded bg-amber-600 text-white">
                      Take Over
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3 flex-1 overflow-y-auto space-y-2">
                {detail.messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-2 rounded-lg text-sm max-w-[85%] ${
                      m.role === "customer"
                        ? "bg-slate-100 mr-auto"
                        : m.role === "human_ops"
                        ? "bg-amber-100 ml-auto"
                        : "bg-emerald-100 ml-auto"
                    }`}
                  >
                    <div className="text-[10px] uppercase text-slate-500 mb-0.5">{m.role}</div>
                    <div>{showMasked ? m.masked : m.text}</div>
                  </div>
                ))}
              </div>

              <div className="p-3 border-t flex gap-2">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply as human ops..."
                  className="flex-1 px-3 py-1.5 text-sm border rounded"
                />
                <button onClick={() => sendTakeover("reply")} className="px-3 py-1.5 text-sm rounded bg-slate-900 text-white">
                  Send
                </button>
              </div>
            </>
          ) : (
            <div className="p-6 text-sm text-slate-500">Select a conversation to inspect.</div>
          )}
        </div>

        {/* Shipment Timeline */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-3 max-h-[65vh] overflow-y-auto">
          <h2 className="font-semibold text-sm mb-3">Shipment Timeline</h2>
          {detail ? (
            <ul className="space-y-2">
              {detail.timeline.map((ev, idx) => (
                <li key={idx} className="text-xs border-l-2 border-indigo-400 pl-2">
                  <div className="font-medium">{ev.event_type}</div>
                  <div className="text-slate-600">{ev.summary}</div>
                  <div className="text-[10px] text-slate-400">{new Date(ev.at).toLocaleTimeString()}</div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-xs text-slate-500">No shipment selected.</div>
          )}
        </div>
      </div>
    </div>
  );
}