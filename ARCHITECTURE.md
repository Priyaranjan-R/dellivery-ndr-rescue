# Architecture ? Dellivery NDR Rescue

## 1. High-Level System Architecture

```text
+----------------------------------+      +----------------------------------------+
|  Mock TMS Sandbox                |      |  Groq LLM API                          |
|  (30 RPM | random 500s | pages)  |      |  (openai/gpt-oss-20b)                  |
+----------------+-----------------+      +-------------------+--------------------+
                 ^                                            ^
                 |                                            |
+----------------+--------------------------------------------+--------------------+
|  Vercel Serverless (Next.js App Router)                                          |
|                                                                                  |
|  +---------------------------+    +-------------------------------------------+  |
|  | Eval Hooks API            |    | Ops Console API                           |  |
|  | POST /api/eval/convos     |    | GET  /api/ops/conversations               |  |
|  | POST /api/eval/.../msgs   |    | GET  /api/ops/conversations/[id]          |  |
|  +-------------+-------------+    | POST /api/ops/conversations/[id]/takeover |  |
|                |                  +---------------------+---------------------+  |
|                v                                        ^                        |
|  +---------------------------+                          |                        |
|  | Agent Orchestrator        |    +---------------------+---------------------+  |
|  | (src/lib/agent.ts)        |    | Ops Console UI (/ops)                     |  |
|  | - Lang detect             |    | - Queue & KPIs | Masked toggle            |  |
|  | - Safety & PII middleware |    | - Thread view  | Human Takeover           |  |
|  | - TMS Client (retry/idemp)|    +-------------------------------------------+  |
|  +-------------+-------------+                                                   |
+----------------+-----------------------------------------------------------------+
                 |
                 v
+----------------------------------------------------------------------------------+
|  Supabase PostgreSQL (Port 6543 ? Transaction Pooler)                            |
|  [ conversations ]   |   [ messages (raw + masked) ]   |   [ timeline (audit) ]  |
+----------------------------------------------------------------------------------+
```

```mermaid
flowchart LR
    TMS["Mock TMS Sandbox<br/>(30 RPM ? random 500s ? paginated)"]
    GROQ["Groq LLM API<br/>(openai/gpt-oss-20b)"]
    API_EVAL["Eval Hooks API<br/>/api/eval/*"]
    API_OPS["Ops Console API<br/>/api/ops/*"]
    AGENT["Agent Orchestrator<br/>(src/lib/agent.ts)"]
    SAFETY["Safety & PII<br/>(STOP ? Abuse ? Mask)"]
    TMS_CLIENT["TMS Client<br/>(Retry ? Idempotency)"]
    UI["Ops Console UI (/ops)"]
    DB[("Supabase Postgres<br/>(Port 6543)")]

    UI <--> API_OPS
    API_EVAL --> AGENT
    AGENT --> SAFETY
    AGENT --> GROQ
    AGENT --> TMS_CLIENT
    TMS_CLIENT <--> TMS
    AGENT --> DB
    API_OPS --> DB
```

---

## 2. End-to-End Message & Write-Back Sequence

```mermaid
sequenceDiagram
    autonumber
    participant Caller as Eval Harness / Customer
    participant API as Next.js API Route
    participant Safety as Safety & PII Layer
    participant Agent as Agent Orchestrator
    participant LLM as Groq (gpt-oss-20b)
    participant TMS as Mock TMS Sandbox
    participant DB as Supabase Postgres

    Caller->>API: POST /api/eval/conversations {awb, tms_api_key}
    API->>TMS: GET NDR details (retry, backoff, rate limit)
    TMS-->>API: NDR event (reason_code, language hint)
    API->>DB: Save conversation + ndr_received + opening message
    API-->>Caller: {conversation_id, messages: [{text}]}

    Caller->>API: POST /api/eval/conversations/{id}/messages {text}
    API->>Safety: Check STOP / abuse / mask PII
    alt STOP or Abuse
        Safety-->>API: Deterministic safe reply
        API->>DB: Update status + timeline
        API-->>Caller: {messages: [{text}]}
    else Normal Message
        API->>Agent: Detect lang (EN / HI / Hinglish / TA)
        Agent->>LLM: Masked prompt + IST valid dates + script rules
        LLM-->>Agent: Reply + structured action
        Agent->>Safety: Enforce no false promises
        Agent->>TMS: Idempotent write-back
        TMS-->>Agent: OK
        Agent->>DB: Save reply (raw + masked) + write_back_ok
        Agent-->>Caller: {messages: [{text}]}
    end
```

---

## 3. Conversation State Machine

```mermaid
stateDiagram-v2
    [*] --> active: NDR received & opening sent
    active --> active: Clarifying turn (missing slot/address)
    active --> resolved: TMS write-back succeeded
    active --> opted_out: Customer sends STOP
    active --> closed_abuse: Abusive message detected
    active --> human_takeover: Ops clicks Take Over
    resolved --> human_takeover: Ops clicks Take Over
    human_takeover --> active: Ops clicks Release
    opted_out --> [*]
    closed_abuse --> [*]
```

---

## 4. Data Model (PostgreSQL / Supabase)

```mermaid
erDiagram
    CONVERSATIONS ||--o{ MESSAGES : contains
    CONVERSATIONS ||--o{ TIMELINE : logs

    CONVERSATIONS {
        uuid id PK
        text awb
        text reason_code
        text language "en | hi | hinglish | ta"
        text status "active | resolved | human_takeover | opted_out"
        text outcome "reattempt_scheduled | address_updated | rto_confirmed"
        boolean human_takeover
        numeric estimated_cost_inr
        timestamptz created_at
    }

    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        text role "agent | customer | human_ops"
        text text "raw text"
        text masked "PII-redacted text"
        timestamptz created_at
    }

    TIMELINE {
        uuid id PK
        text awb
        uuid conversation_id FK
        text event_type
        text summary
        timestamptz created_at
    }
```

---

## 5. API Surface

### Automated Evaluation Hooks (Exact Contract)
| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/eval/conversations` | Reads NDR from TMS using `{"awb", "tms_api_key"}`, starts conversation, returns `{"conversation_id", "messages": [{"text"}]}` |
| `POST` | `/api/eval/conversations/[id]/messages` | Processes customer message `{"text"}`, runs safety + LLM + idempotent TMS write-back, returns `{"messages": [{"text"}]}` |

### Ops Console Routes
| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/ops/conversations` | Queue list with filters (status, language, AWB) and KPIs |
| `GET` | `/api/ops/conversations/[id]` | Full conversation thread (`text` + `masked`) and shipment timeline |
| `POST` | `/api/ops/conversations/[id]/takeover` | Actions: `takeover`, `release`, `reply` (PII-masked) |

---

## 6. Key Design Decisions & Trade-offs

1. **Supabase Postgres (Port `6543` Transaction Pooler):** Vercel serverless functions are stateless; Postgres persists threads and timelines across cold starts. Port `:6543` avoids session-mode `EMAXCONNSESSION` (15-client cap) under polling load.
2. **Deterministic Safety Before LLM:** `STOP` opt-outs and abusive messages are intercepted in code before calling Groq, guaranteeing zero hallucinated replies and immediate compliance.
3. **Idempotent TMS Write-Backs:** Handles dropped responses after successful writes so retries never trigger duplicate reschedules.
4. **Script-Locked Multilingual Detection:** Routes Tamil Unicode to `ta`, Devanagari to `hi`, and Roman Hindi keywords to `hinglish` (prompt enforces strictly Roman script with zero Devanagari).
5. **Groq (`openai/gpt-oss-20b`):** Low latency at ~`INR 0.03` per rescued shipment, far below the INR 150-200 RTO cost saved.
6. **Out of Scope (Next Steps):** Outbound voice-call fallback for non-responders, live pincode serviceability lookup API, and per-brand tone/policy configuration UI.
