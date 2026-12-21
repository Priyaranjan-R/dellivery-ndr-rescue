import crypto from "crypto";

export type ReattemptSlot = "morning" | "afternoon" | "evening";

export interface TmsNdrEvent {
  awb: string;
  reason_code?: string;
  status?: string;
  language?: string;
  customer_name?: string;
  [key: string]: unknown;
}

export interface TmsShipment {
  awb: string;
  status?: string;
  timeline?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface TmsClientConfig {
  baseUrl?: string;
  apiKey: string;
  maxRequestsPerMinute?: number;
  maxRetries?: number;
}

class TokenBucket {
  private tokens: number;
  private lastRefill = Date.now();
  constructor(private readonly capacity: number, private readonly refillPerMs: number) {
    this.tokens = capacity;
  }

  async acquire(): Promise<void> {
    while (true) {
      const now = Date.now();
      const elapsed = now - this.lastRefill;
      this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerMs);
      this.lastRefill = now;
      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }
      await new Promise((r) => setTimeout(r, Math.ceil((1 - this.tokens) / this.refillPerMs)));
    }
  }
}

/**
 * Validates that a YYYY-MM-DD date is between today and +3 days in IST, and not a Sunday.
 */
export function isValidReattemptDateIST(dateStr: string): { valid: boolean; reason?: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return { valid: false, reason: "Date must be YYYY-MM-DD" };
  }
  const nowIst = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const todayIst = new Date(nowIst.getFullYear(), nowIst.getMonth(), nowIst.getDate());
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const diffDays = Math.round((target.getTime() - todayIst.getTime()) / 86_400_000);

  if (diffDays < 0 || diffDays > 3) {
    return { valid: false, reason: "Re-attempt date must be between today and 3 days ahead (IST)" };
  }
  if (target.getDay() === 0) {
    return { valid: false, reason: "Re-attempt cannot be scheduled on Sunday" };
  }
  return { valid: true };
}

export class TmsClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly maxRetries: number;
  private readonly bucket: TokenBucket;

  constructor(config: TmsClientConfig) {
    this.baseUrl = (config.baseUrl ?? process.env.TMS_BASE_URL ?? "https://d2fx6o52qv8n2b.cloudfront.net").replace(/\/$/, "");
    this.apiKey = config.apiKey;
    this.maxRetries = config.maxRetries ?? 4;
    const rpm = config.maxRequestsPerMinute ?? 25;
    this.bucket = new TokenBucket(rpm, rpm / 60_000);
  }

  static makeIdempotencyKey(awb: string, action: string, payload: Record<string, unknown>): string {
    const keys = Object.keys(payload).sort();
    const canonical = JSON.stringify({ awb, action, ...payload }, ["awb", "action", ...keys]);
    return crypto.createHash("sha256").update(canonical).digest("hex").slice(0, 32);
  }

  private async request<T>(path: string, init: RequestInit = {}, timeoutMs = 8000): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      await this.bucket.acquire();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${this.baseUrl}${path}`, {
          ...init,
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
            ...(init.headers ?? {}),
          },
        });
        clearTimeout(timer);

        if (res.status === 429) {
          const retryAfterSec = Number(res.headers.get("retry-after") ?? "2");
          await new Promise((r) => setTimeout(r, Math.max(1000, retryAfterSec * 1000)));
          lastError = new Error(`TMS 429 rate limited`);
          continue;
        }
        if (res.status >= 500) {
          throw new Error(`TMS transient error ${res.status}: ${await res.text()}`);
        }
        if (!res.ok) {
          throw new Error(`TMS non-retryable ${res.status}: ${await res.text()}`);
        }
        return (await res.json()) as T;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        const msg = err instanceof Error ? err.message : "";
        if (msg.startsWith("TMS non-retryable") || attempt === this.maxRetries) break;
        const jitter = Math.random() * 250;
        const backoff = Math.min(8000, 400 * 2 ** attempt) + jitter;
        await new Promise((r) => setTimeout(r, backoff));
      }
    }
    throw lastError;
  }

  // --- Reads ---
  async listNdrPage(params: { status?: "open" | "closed"; page?: number; per_page?: number; awb?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.awb) qs.set("awb", params.awb);
    qs.set("page", String(params.page ?? 1));
    qs.set("per_page", String(params.per_page ?? 50));
    return this.request<{ items?: TmsNdrEvent[]; data?: TmsNdrEvent[]; next_page?: number | null }>(
      `/v1/ndr?${qs.toString()}`
    );
  }

  async listAllNdrs(status: "open" | "closed" = "open"): Promise<TmsNdrEvent[]> {
    const all: TmsNdrEvent[] = [];
    let page: number | null | undefined = 1;
    while (page != null) {
      const res = await this.listNdrPage({ status, page, per_page: 50 });
      const batch = res.items ?? res.data ?? [];
      all.push(...batch);
      page = res.next_page ?? null;
    }
    return all;
  }

  async getNdrByAwb(awb: string): Promise<TmsNdrEvent | null> {
    const res = await this.listNdrPage({ awb });
    const batch = res.items ?? res.data ?? [];
    return batch[0] ?? null;
  }

  async getShipment(awb: string): Promise<TmsShipment> {
    return this.request<TmsShipment>(`/v1/shipments/${encodeURIComponent(awb)}`);
  }

  async checkPincode(pincode: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(`/v1/pincodes/${encodeURIComponent(pincode)}`);
  }

  // --- Safe Writes (Idempotency-Key + read-after-error verification) ---
  private async safeWrite(
    awb: string,
    action: string,
    path: string,
    payload: Record<string, unknown>
  ): Promise<{ deduplicated: boolean; response?: Record<string, unknown>; shipment?: TmsShipment }> {
    const idempotencyKey = TmsClient.makeIdempotencyKey(awb, action, payload);
    try {
      const response = await this.request<Record<string, unknown>>(path, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(payload),
      });
      return { deduplicated: false, response };
    } catch (err) {
      // Response may have dropped after write succeeded — check live shipment state before failing/retrying.
      const shipment = await this.getShipment(awb).catch(() => undefined);
      if (shipment && JSON.stringify(shipment).includes(action)) {
        return { deduplicated: true, shipment };
      }
      throw err;
    }
  }

  scheduleReattempt(awb: string, payload: { date: string; slot: ReattemptSlot; note?: string }) {
    const check = isValidReattemptDateIST(payload.date);
    if (!check.valid) throw new Error(check.reason);
    return this.safeWrite(awb, "reattempt", `/v1/shipments/${encodeURIComponent(awb)}/reattempt`, {
      date: payload.date,
      slot: payload.slot,
      note: payload.note ?? "Scheduled via NDR rescue agent",
    });
  }

  updateAddress(awb: string, payload: { line1: string; landmark: string; city: string; pincode: string }) {
    return this.safeWrite(awb, "address", `/v1/shipments/${encodeURIComponent(awb)}/address`, payload);
  }

  switchToPrepaid(awb: string) {
    return this.safeWrite(awb, "payment-mode", `/v1/shipments/${encodeURIComponent(awb)}/payment-mode`, {
      mode: "prepaid",
    });
  }

  confirmRto(awb: string, reason: string) {
    return this.safeWrite(awb, "rto", `/v1/shipments/${encodeURIComponent(awb)}/rto`, { reason });
  }

  optOut(awb: string) {
    return this.safeWrite(awb, "opt-out", `/v1/shipments/${encodeURIComponent(awb)}/opt-out`, {});
  }

  registerWebhook(url: string) {
    return this.request<Record<string, unknown>>(`/v1/webhooks`, {
      method: "POST",
      body: JSON.stringify({ url }),
    });
  }

  createSandboxNdr(payload: { reason_code: string; language: string; customer_name: string }) {
    return this.request<Record<string, unknown>>(`/v1/sandbox/ndr`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
}