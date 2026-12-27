# Dellivery NDR Rescue

AI-powered Non-Delivery Report (NDR) rescue agent and Ops Console built with **Next.js (App Router, Turbopack)**, **TypeScript**, **PostgreSQL (Supabase)**, and **Groq** (`openai/gpt-oss-20b`). Resolves failed COD deliveries via natural conversation in **English**, **Hinglish (strictly Roman script)**, **Hindi (Devanagari)**, and **Tamil**, then writes outcomes back idempotently to the TMS.

## Live Demo & Links
- **Ops Console:** https://dellivery-ndr-rescue-theta-seven.vercel.app/ops
- **GitHub Repository:** https://github.com/Priyaranjan-R/dellivery-ndr-rescue
- **Discovery Note:** [`docs/discovery.md`](docs/discovery.md)
- **Architecture & Diagrams:** [`ARCHITECTURE.md`](ARCHITECTURE.md)

## Features & Status
| Area | Status | Details |
| --- | --- | --- |
| **TMS Sandbox Integration** | Done | Fetches NDR details and writes back outcomes (`DLVS...`) via `src/lib/tms-client.ts` with retries, backoff, rate limiting (30 RPM), pagination, and idempotency |
| **Conversational Agent** | Done | Reattempt slot scheduling, date/slot extraction, address updates, prepaid switches, RTO confirmations, `STOP` opt-out, and polite abuse closure |
| **Multilingual Support** | Done | English, Roman Hinglish (zero Devanagari), Hindi (Devanagari), and Tamil matching the customer's language |
| **PII Masking & Safety** | Done | Masks phone numbers/sensitive data before logging and in prompts (`src/lib/pii.ts`, `src/lib/safety.ts`); no false promises |
| **Persistent Storage** | Done | Full PostgreSQL persistence on Supabase (`conversations`, `messages`, `shipment_timeline`, `idempotency_keys`, `brand_configs`) |
| **Ops Console (`/ops`)** | Done | Live KPIs (contacted, resolved, rescued %, median TTR, ? cost/rescued), search/filters, masked toggle, thread view, shipment timeline, and human takeover/release |
| **Eval Hooks** | Done | Exact required endpoints exposed (see below) |

## Automated Evaluation Endpoints (Exact)
- `POST /api/eval/conversations` ? Body: `{"awb": "DLVS8E267926", "tms_api_key": "<key>"}` ? Returns `{"conversation_id", "messages": [{"text"}]}`
- `POST /api/eval/conversations/[id]/messages` ? Body: `{"text": "Kal subah deliver kar dena please"}` ? Returns `{"messages": [{"text"}]}` after acting & TMS write-back
- `GET /api/eval/conversations/[id]` ? Inspect conversation state
- `POST /api/eval/conversations/[id]/takeover` ? Takeover / release / human reply

## Ops Console API Routes
- `GET /api/ops/conversations` ? Queue list with filters + aggregate KPIs
- `GET /api/ops/conversations/[id]` ? Full thread (raw + masked) + shipment timeline
- `POST /api/ops/conversations/[id]/takeover` ? Actions: `takeover`, `release`, `reply`

## Local Setup
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Environment variables:**
   Copy `.env.example` to `.env.local` and fill in your values:
   ```env
   DATABASE_URL=postgresql://postgres.<project-ref>:<password>@<host>:6543/postgres
   LLM_BASE_URL=https://api.groq.com/openai/v1
   LLM_API_KEY=gsk_...
   LLM_MODEL=openai/gpt-oss-20b
   TMS_BASE_URL=https://d2fx6o52qv8n2b.cloudfront.net
   ENABLE_EVAL_HOOKS=true
   ```
   > **Vercel / Serverless note:** Use Supabase's **Transaction pooler** port **`:6543`** to prevent `EMAXCONNSESSION` (15-client cap) errors.
3. **Run dev server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000/ops`.

## Test Access
- **Ops Console:** Publicly accessible at `/ops` (no login required).
- **TMS Sandbox Key:** Create via `POST /v1/sandbox/tenants` on `https://d2fx6o52qv8n2b.cloudfront.net`.

## AI Usage Log
Used AI coding assistance (Gemini) for scaffolding Next.js route handlers, debugging Vercel/Supabase connection pooling, enforcing Roman-script Hinglish in the system prompt, and drafting documentation. All endpoints, database persistence, and live UI flows were tested and verified directly against the TMS sandbox and Vercel deployment.
