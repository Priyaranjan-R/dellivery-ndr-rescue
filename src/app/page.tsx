'use client';

import { useState } from 'react';
import Link from 'next/link';

const SAMPLES = {
  hinglish: {
    label: 'Hinglish',
    cust: 'Kal subah 10-12 baje deliver kar dena please. mera no 9876543210',
    custMasked: 'Kal subah 10-12 baje deliver kar dena please. mera no [PHONE]',
    agent: 'Got it! Aapka delivery attempt kal subah (10 AM - 12 PM) ke liye reschedule kar diya gaya hai.',
    tag: 'reattempt_scheduled',
  },
  english: {
    label: 'English',
    cust: 'Please deliver tomorrow evening. Call 9876543210 if gate is locked.',
    custMasked: 'Please deliver tomorrow evening. Call [PHONE] if gate is locked.',
    agent: 'Confirmed. Re-attempt scheduled for tomorrow evening slot. Updates sent to your number.',
    tag: 'reattempt_scheduled',
  },
  hindi: {
    label: 'Hindi',
    cust: 'कल दोपहर में डिलीवर कर दीजिए, फोन 9876543210',
    custMasked: 'कल दोपहर में डिलीवर कर दीजिए, फोन [PHONE]',
    agent: 'ठीक है! आपकी डिलीवरी कल दोपहर के स्लॉट में शेड्यूल कर दी गई है।',
    tag: 'reattempt_scheduled',
  },
  tamil: {
    label: 'Tamil',
    cust: 'நாளை காலை டெலிவரி செய்யுங்கள். எண் 9876543210',
    custMasked: 'நாளை காலை டெலிவரி செய்யுங்கள். எண் [PHONE]',
    agent: 'சரி! உங்கள் டெலிவரி நாளை காலை நேரத்திற்கு மீண்டும் திட்டமிடப்பட்டுள்ளது.',
    tag: 'reattempt_scheduled',
  },
};

export default function HomePage() {
  const [lang, setLang] = useState<'hinglish' | 'english' | 'hindi' | 'tamil'>('hinglish');
  const [masked, setMasked] = useState(true);
  const s = SAMPLES[lang];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 antialiased selection:bg-indigo-500/30">
      {/* Subtle Ambient Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-600/20 via-fuchsia-500/15 to-cyan-500/20 blur-[120px]" />
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-purple-500 to-cyan-400 text-xs font-bold text-white shadow-lg shadow-indigo-500/25">
              DN
            </span>
            <span className="text-sm font-semibold tracking-tight text-white">Dellivery NDR Rescue</span>
          </div>
          <nav className="hidden items-center gap-7 text-sm text-zinc-400 md:flex">
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#workflow" className="transition hover:text-white">Workflow</a>
            <a href="https://github.com/Priyaranjan-R/dellivery-ndr-rescue" target="_blank" rel="noreferrer" className="transition hover:text-white">GitHub</a>
          </nav>
          <Link
            href="/ops"
            className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            Open Ops Console →
          </Link>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-6 pb-24 pt-20 md:pt-28">
        {/* Hero */}
        <section className="grid items-center gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live on Vercel · Supabase Postgres · Groq LLM
            </div>
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
              Rescue failed COD deliveries before they turn into{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
                RTO losses.
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-zinc-400">
              Automated WhatsApp-style resolution in English, Roman Hinglish, Hindi, and Tamil—writing structured outcomes back to your TMS idempotently with full ops oversight.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/ops"
                className="rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-90"
              >
                Launch Ops Console
              </Link>
              <a
                href="https://github.com/Priyaranjan-R/dellivery-ndr-rescue"
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
              >
                View Source
              </a>
            </div>
          </div>

          {/* Interactive Thread Preview */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111114]/90 shadow-2xl shadow-black/60 backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">DLVS8E267926</span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                    {s.tag}
                  </span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
                  <input
                    type="checkbox"
                    checked={masked}
                    onChange={(e) => setMasked(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  PII Masked
                </label>
              </div>

              <div className="flex gap-1.5 border-b border-white/5 px-4 py-2.5">
                {(Object.keys(SAMPLES) as Array<keyof typeof SAMPLES>).map((key) => (
                  <button
                    key={key}
                    onClick={() => setLang(key)}
                    className={
                      'rounded-full px-3 py-1 text-xs font-medium transition ' +
                      (lang === key
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-400 hover:bg-white/5 hover:text-white')
                    }
                  >
                    {SAMPLES[key].label}
                  </button>
                ))}
              </div>

              <div className="space-y-3 p-5 text-sm">
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-white/10 bg-zinc-900 px-4 py-2.5 text-zinc-200">
                  <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">Customer</div>
                  {masked ? s.custMasked : s.cust}
                </div>
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm border border-indigo-500/30 bg-indigo-500/15 px-4 py-2.5 text-indigo-100">
                  <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-indigo-300">Agent · Groq</div>
                  {s.agent}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* KPI Strip */}
        <section className="mt-20 grid grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:grid-cols-4">
          {[
            { value: '18%', label: 'COD first-attempt failure' },
            { value: '₹150–200', label: 'Saved per prevented RTO' },
            { value: '₹0.03', label: 'LLM cost / rescued order' },
            { value: '4 Langs', label: 'EN · HI · Hinglish · TA' },
          ].map((item) => (
            <div key={item.label} className="text-center md:text-left">
              <div className="text-2xl font-semibold tracking-tight text-white md:text-3xl">{item.value}</div>
              <div className="mt-1 text-xs text-zinc-400">{item.label}</div>
            </div>
          ))}
        </section>

        {/* Bento Features */}
        <section id="features" className="mt-24">
          <div className="mb-10">
            <h2 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">Built for production ops</h2>
            <p className="mt-2 text-sm text-zinc-400">Everything needed to move from manual calling queues to auditable, automated NDR resolution.</p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: 'Idempotent TMS Client',
                desc: 'Retries with exponential backoff, 30 RPM rate limiting, pagination, and safe write-backs that prevent double reschedules.',
                accent: 'from-indigo-500/20 to-transparent',
              },
              {
                title: 'Script-Locked Multilingual',
                desc: 'Detects English, Hindi (Devanagari), Roman Hinglish (strictly zero Devanagari), and Tamil automatically per customer.',
                accent: 'from-fuchsia-500/20 to-transparent',
              },
              {
                title: 'Safety & PII Guardrails',
                desc: 'Masks phone numbers before logs/LLM calls, enforces no false refund promises, and closes immediately on STOP or abuse.',
                accent: 'from-cyan-500/20 to-transparent',
              },
              {
                title: 'Live Ops Console',
                desc: 'Searchable queue, raw/masked toggle, one-click human takeover/release, live KPIs, and per-shipment timeline.',
                accent: 'from-emerald-500/20 to-transparent',
              },
              {
                title: 'Structured Outcomes',
                desc: 'Extracts validated IST delivery dates (excluding Sundays), corrected addresses, prepaid switches, and RTO confirmations.',
                accent: 'from-amber-500/20 to-transparent',
              },
              {
                title: 'Serverless Persistence',
                desc: 'Backed by Supabase PostgreSQL on Transaction Pooler (:6543) for zero cold-start data loss across Vercel deployments.',
                accent: 'from-violet-500/20 to-transparent',
              },
            ].map((f) => (
              <div
                key={f.title}
                className={'rounded-2xl border border-white/10 bg-gradient-to-b ' + f.accent + ' bg-[#111114]/60 p-6 transition hover:border-white/20'}
              >
                <h3 className="text-base font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="mt-24">
          <h2 className="mb-8 text-2xl font-semibold tracking-tight text-white md:text-3xl">How it flows</h2>
          <div className="grid gap-4 md:grid-cols-4">
            {[
              ['01', 'NDR Event', 'Reads failed attempt & reason code from Mock TMS.'],
              ['02', 'AI Outreach', 'Starts conversation in the customer language.'],
              ['03', 'Guardrails', 'Masks PII, checks STOP/abuse, validates slot.'],
              ['04', 'Write-Back', 'Updates TMS idempotently & logs timeline.'],
            ].map(([num, title, desc]) => (
              <div key={num} className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                <span className="text-xs font-mono text-indigo-400">{num}</span>
                <h3 className="mt-2 text-sm font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 py-8 text-xs text-zinc-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <span>Dellivery NDR Rescue · Built by Priyaranjan R</span>
          <div className="flex gap-6">
            <Link href="/ops" className="hover:text-white">Ops Console</Link>
            <a href="https://github.com/Priyaranjan-R/dellivery-ndr-rescue" target="_blank" rel="noreferrer" className="hover:text-white">GitHub</a>
            <a href="https://github.com/Priyaranjan-R/dellivery-ndr-rescue/blob/main/ARCHITECTURE.md" target="_blank" rel="noreferrer" className="hover:text-white">Architecture</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
