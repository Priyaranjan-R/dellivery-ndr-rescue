'use client';

import { useEffect, useState, useCallback } from 'react';

interface Conversation {
  id: string;
  awb: string;
  reason_code: string;
  language: string;
  status: string;
  outcome: string | null;
  human_takeover: boolean;
  estimated_cost_inr: number | string;
  last_message?: string;
  created_at: string;
}

interface Message {
  id: string;
  role: 'agent' | 'customer' | 'human_ops';
  text: string;
  masked?: string;
  created_at: string;
}

interface TimelineEvent {
  id: string;
  event_type: string;
  summary: string;
  created_at: string;
}

interface KPIs {
  contacted: number;
  resolved: number;
  rescued_pct: number;
  median_ttr_min: number;
  cost_per_rescued_inr: number;
}

export default function OpsConsolePage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [kpis, setKpis] = useState<KPIs>({
    contacted: 0,
    resolved: 0,
    rescued_pct: 0,
    median_ttr_min: 0,
    cost_per_rescued_inr: 0,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [masked, setMasked] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(false);

  const selected = conversations.find((c) => c.id === selectedId) || null;

  const fetchQueue = useCallback(async () => {
    try {
      const res = await fetch('/api/ops/conversations', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const list: Conversation[] = Array.isArray(data) ? data : data.conversations || [];
      setConversations(list);
      if (data.kpis) setKpis(data.kpis);
      if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    } catch {
      // keep existing UI state on transient poll error
    }
  }, [selectedId]);

  const fetchDetail = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/ops/conversations/${id}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
      setTimeline(data.timeline || []);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    fetchQueue();
    const t = setInterval(fetchQueue, 8000);
    return () => clearInterval(t);
  }, [fetchQueue]);

  useEffect(() => {
    if (selectedId) fetchDetail(selectedId);
  }, [selectedId, fetchDetail]);

  const handleTakeoverAction = async (action: 'takeover' | 'release' | 'reply') => {
    if (!selectedId) return;
    if (action === 'reply' && !replyText.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/ops/conversations/${selectedId}/takeover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'reply' ? { action, text: replyText.trim() } : { action }),
      });
      if (res.ok) {
        if (action === 'reply') setReplyText('');
        await Promise.all([fetchQueue(), fetchDetail(selectedId)]);
      }
    } finally {
      setLoading(false);
    }
  };

  const filtered = conversations.filter((c) => {
    const q = search.toLowerCase();
    const matchQ =
      !q ||
      c.awb?.toLowerCase().includes(q) ||
      c.reason_code?.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || c.status === statusFilter;
    const matchLang = langFilter === 'all' || c.language === langFilter;
    return matchQ && matchStatus && matchLang;
  });

  const statusBadge = (status: string) => {
    if (status === 'resolved') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (status === 'human_takeover') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    if (status === 'opted_out' || status === 'closed_abuse') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 antialiased selection:bg-indigo-500/30">
      {/* Ambient gradient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/2 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-600/20 via-fuchsia-500/12 to-cyan-500/20 blur-[120px]" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-cyan-400 text-xs font-bold text-white shadow-lg shadow-indigo-500/25">
              DN
            </span>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-white">
                Dellivery NDR Rescue — Ops Console
              </h1>
              <p className="text-xs text-zinc-400">
                Live WhatsApp rescue queue, human takeover, and per-shipment timeline
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              fetchQueue();
              if (selectedId) fetchDetail(selectedId);
            }}
            className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            Refresh
          </button>
        </div>
      </header>

      <main className="relative mx-auto max-w-[1440px] space-y-5 px-6 py-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            { label: 'Contacted', value: kpis.contacted ?? conversations.length, accent: 'from-indigo-500/15' },
            { label: 'Resolved', value: kpis.resolved ?? 0, accent: 'from-emerald-500/15' },
            { label: 'Rescued %', value: `${kpis.rescued_pct ?? 0}%`, accent: 'from-cyan-500/15' },
            { label: 'Median TTR', value: `${kpis.median_ttr_min ?? 0}m`, accent: 'from-fuchsia-500/15' },
            { label: 'Cost / Rescued', value: `₹${kpis.cost_per_rescued_inr ?? 0}`, accent: 'from-amber-500/15' },
          ].map((k) => (
            <div
              key={k.label}
              className={`rounded-2xl border border-white/10 bg-gradient-to-b ${k.accent} to-[#111114]/80 p-4 backdrop-blur-sm`}
            >
              <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                {k.label}
              </div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
                {k.value}
              </div>
            </div>
          ))}
        </section>

        {/* Filters */}
        <section className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search AWB or reason..."
            className="w-full max-w-xs rounded-xl border border-white/10 bg-[#111114] px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-indigo-500/60"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#111114] px-3.5 py-2 text-sm text-zinc-200 outline-none focus:border-indigo-500/60"
          >
            <option value="all">All statuses</option>
            <option value="active">active</option>
            <option value="resolved">resolved</option>
            <option value="human_takeover">human_takeover</option>
            <option value="opted_out">opted_out</option>
          </select>
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#111114] px-3.5 py-2 text-sm text-zinc-200 outline-none focus:border-indigo-500/60"
          >
            <option value="all">All languages</option>
            <option value="en">English</option>
            <option value="hinglish">Hinglish</option>
            <option value="hi">Hindi</option>
            <option value="ta">Tamil</option>
          </select>
        </section>

        {/* 3-Column Console */}
        <section className="grid gap-4 lg:grid-cols-12">
          {/* Left: Queue */}
          <div className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111114]/85 lg:col-span-3">
            <div className="border-b border-white/10 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Queue ({filtered.length})
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-500">No conversations found</div>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      selectedId === c.id
                        ? 'border-indigo-500/50 bg-indigo-500/15'
                        : 'border-transparent bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{c.awb}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusBadge(c.status)}`}>
                        {c.status}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-400">
                      {c.reason_code} · {c.language}
                      {c.outcome ? ` · ${c.outcome}` : ''}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Center: Thread */}
          <div className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111114]/85 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-white">
                  {selected ? selected.awb : 'Select a conversation'}
                </div>
                {selected && (
                  <div className="text-xs text-zinc-400">
                    {selected.reason_code} · {selected.status}
                  </div>
                )}
              </div>

              {selected && (
                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={masked}
                      onChange={(e) => setMasked(e.target.checked)}
                      className="accent-indigo-500"
                    />
                    Masked
                  </label>
                  {selected.human_takeover ? (
                    <button
                      disabled={loading}
                      onClick={() => handleTakeoverAction('release')}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                    >
                      Release to AI
                    </button>
                  ) : (
                    <button
                      disabled={loading}
                      onClick={() => handleTakeoverAction('takeover')}
                      className="rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-xs font-semibold text-white shadow shadow-amber-500/20 transition hover:opacity-90"
                    >
                      Take Over
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m) => {
                const body = masked && m.masked ? m.masked : m.text;
                const isAgent = m.role === 'agent';
                const isHuman = m.role === 'human_ops';
                return (
                  <div
                    key={m.id}
                    className={`max-w-[85%] rounded-2xl border px-4 py-2.5 text-sm leading-relaxed ${
                      isAgent
                        ? 'ml-auto rounded-tr-sm border-emerald-500/25 bg-emerald-500/10 text-emerald-100'
                        : isHuman
                        ? 'ml-auto rounded-tr-sm border-amber-500/30 bg-amber-500/15 text-amber-100'
                        : 'rounded-tl-sm border-white/10 bg-zinc-900/90 text-zinc-200'
                    }`}
                  >
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {m.role}
                    </div>
                    {body}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleTakeoverAction('reply');
              }}
              className="flex items-center gap-2 border-t border-white/10 p-3"
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Reply as human ops..."
                className="flex-1 rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-indigo-500/60"
              />
              <button
                type="submit"
                disabled={loading || !selected}
                className="rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </div>

          {/* Right: Shipment Timeline */}
          <div className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111114]/85 lg:col-span-3">
            <div className="border-b border-white/10 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Shipment Timeline
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {timeline.length === 0 ? (
                <div className="text-xs text-zinc-500">No events logged</div>
              ) : (
                timeline.map((ev) => (
                  <div key={ev.id} className="relative border-l border-indigo-500/30 pl-3.5">
                    <span className="absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full bg-indigo-400" />
                    <div className="text-xs font-semibold text-white">{ev.event_type}</div>
                    <div className="text-xs text-zinc-400">{ev.summary}</div>
                    <div className="mt-0.5 text-[10px] text-zinc-500">
                      {new Date(ev.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
