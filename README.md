@'

\# Delhivery NDR Rescue Agent



AI-powered Non-Delivery Report (NDR) rescue agent built with Next.js (App Router, Turbopack), TypeScript, PostgreSQL (Supabase), and an OpenAI-compatible LLM endpoint (Groq). Resolves delivery failures via natural conversation in English, Hinglish (Roman script), Hindi, and Tamil while keeping cost under Rs 10 per rescued shipment.



\## Features \& Status

\- \*\*TMS Sandbox Integration:\*\* Fetches NDR details and writes back delivery reschedules (`DLVS...`) via `src/lib/tms-client.ts`.

\- \*\*Conversational Agent:\*\* Handles reattempt scheduling, date/slot extraction, address updates, prepaid switches, RTO confirmations, opt-out (`STOP`), and abusive-message termination.

\- \*\*Multilingual Support:\*\* Replies in English, Roman Hinglish, Hindi (Devanagari), and Tamil matching the customer's language.

\- \*\*PII Masking \& Safety:\*\* Masks phone numbers/sensitive data before logging (`src/lib/pii.ts`, `src/lib/safety.ts`).

\- \*\*Persistent Storage:\*\* Full PostgreSQL persistence on Supabase (`conversations`, `messages`, `shipment\_timeline`, `idempotency\_keys`, `brand\_configs`).

\- \*\*Ops Console (`/ops`):\*\* Live KPIs (contacted, resolved, rescued %, median time to resolve, cost/rescued INR), search/filter, conversation thread view, shipment timeline, and human takeover/release controls.

\- \*\*Eval Hooks:\*\* Exposes required endpoints (`/api/eval/conversations`, `/api/eval/conversations/\[id]`, `/api/eval/conversations/\[id]/messages`, `/api/eval/conversations/\[id]/takeover`).



\## Setup

1\. Install dependencies:

&#x20;  ```bash

&#x20;  npm install

