\# Discovery Note — Dellivery NDR Rescue Pilot



\*\*Prepared by:\*\* Forward Deployed Engineer (5-day placement)  

\*\*Client:\*\* Dellivery (Last-Mile Operations)  

\*\*Stakeholders:\*\* Ritu Malhotra (Head of Last-Mile Ops), Karan (TMS Engineer), Fatima (NDR Desk Lead)



\---



\## 1. Context \& Problem

About \*\*18% of Cash-on-Delivery (COD) shipments\*\* fail on the first delivery attempt, generating a Non-Delivery Report (NDR). Each return-to-origin (RTO) costs the D2C brand \*\*INR 150–200\*\* in two-way freight, driving brand churn across Dellivery's 2,000 D2C brands.



\## 2. Users

\* \*\*End customers:\*\* COD shoppers across India receiving failed-delivery outreach. Roughly half in North India reply in Roman-script Hinglish; Tamil Nadu customers mostly reply in Tamil; older customers in UP/Bihar use Devanagari Hindi; others use English.

\* \*\*NDR Ops Desk (40 agents, Gurugram, led by Fatima):\*\* Currently working from spreadsheets and calling customers manually. Needs live visibility, filters, human takeover, and clear escalation queues.

\* \*\*Ops Leadership (Ritu Malhotra):\*\* Tracks rescued %, RTO reduction, re-attempt success, median time to resolve, and \*\*₹ cost per rescued shipment\*\* (target: \*\*< ₹10\*\* for Finance approval).

\* \*\*TMS Engineering (Karan):\*\* Owns the legacy sandbox/TMS API (rate-limited, intermittent 5xx errors, webhook delivery drops).



\## 3. Today's Process (Baseline)

1\. First delivery attempt fails; courier logs an NDR in the TMS.

2\. The 40-person Gurugram desk exports/reads spreadsheets and dials customers manually.

3\. They reach only \*\*\~35%\*\* of customers—frequently \*after\* the courier has already marked the shipment for RTO.

4\. High manual effort, slow response times, and missed rescue windows keep pilot brand RTO rates at \*\*31%\*\*.



\## 4. Success Metrics (4-Week Pilot Targets)

| Metric | Baseline | 4-Week Target |

| :--- | :--- | :--- |

| Contact speed after NDR | Hours / next day | \*\*< 30 minutes\*\* |

| Pilot brand RTO rate | \*\*31%\*\* | \*\*< 24%\*\* |

| Re-attempt delivery success | — | \*\*> 70%\*\* |

| Median time to resolve | — | \*\*< 2 hours\*\* |

| Cost per rescued shipment | Manual desk labor | \*\*< ₹10 / rescued shipment\*\* |

| Double-reschedule incidents | Vendor penalty risk | \*\*0\*\* (enforced via idempotency) |



\## 5. Scope \& Non-Scope

\*\*In Scope (5-Day Pilot)\*\*

\* Poll paginated TMS NDR feed (supplemented by webhook endpoint, since webhooks drop events).

\* Automated multilingual WhatsApp-style chat agent (English, Hinglish, Hindi script, Tamil script) tailored to each failure reason.

\* Structured outcome handling \& TMS write-back with `Idempotency-Key` + read-after-error verification:

&#x20; \* Re-attempt scheduling (today to +3 days IST, no Sundays; `morning` / `afternoon` / `evening`).

&#x20; \* Address correction (house number/line1, landmark, city, pincode) validated via `GET /v1/pincodes/{pincode}` before writing.

&#x20; \* COD-to-prepaid switch (`POST /v1/shipments/{awb}/payment-mode`) so TMS sends the payment link.

&#x20; \* Confirmed RTO on persistent refusal / "not ordered" (after gentle family-member check) or polite close on abuse.

\* One reminder for non-replies, then escalate to the human ops desk.

\* Hard `STOP` opt-out calling `POST /v1/shipments/{awb}/opt-out` with permanent suppression.

\* PII masking (phone numbers, emails, IDs) before all LLM calls and logs; deterministic blocker against refund/discount/free-delivery promises.

\* Ops console: live filtered list, conversation view, human takeover, per-shipment timeline, and live KPIs.

\* Eval harness across 300 sample conversations measuring outcome accuracy and ₹ cost per rescued shipment.



\*\*Out of Scope (Non-Scope for Week 1)\*\*

\* Live WhatsApp Business API (BSP) template approvals and production Meta billing (using WhatsApp-style web chat for pilot validation).

\* Automated outbound voice calls for non-responders (post-pilot phase).

\* Issuing refunds, discounts, coupons, or fee waivers (strictly prohibited by brand policy).

\* Changes to core TMS rate limits or legacy courier app UI.



\## 6. Key Risks \& Mitigations

| Risk | Impact | Mitigation |

| :--- | :--- | :--- |

| \*\*Dropped write response / double reschedule\*\* | Courier gets penalised for duplicate run | Always send deterministic `Idempotency-Key`; on timeout/5xx, run `GET /v1/shipments/{awb}` before retrying. |

| \*\*TMS 30 req/min limit \& random 500s\*\* | Missed NDRs or stalled write-backs | Token-bucket rate limiter capped at 25 req/min; honor `Retry-After` on 429; exponential backoff + jitter on 5xx. |

| \*\*Missed webhook events\*\* | Customers never contacted | Webhook optional; primary ingestion is scheduled polling of paginated `GET /v1/ndr`. |

| \*\*PII leakage to third-party AI\*\* | Legal/compliance violation | Deterministic regex masking \*before\* LLM prompts and log writes; unmask only at TMS write-back boundary. |

| \*\*False promises (discounts/refunds)\*\* | Brand chargebacks (previous 10% incident) | Both system-prompt rules and deterministic post-generation regex filter blocking refund/discount/waiver language. |

| \*\*Unserviceable pincode / Sunday slot\*\* | Failed write-back or angry customer | Validate pincode via `GET /v1/pincodes/{pincode}` and IST date rules (today..+3d, no Sunday) before calling write APIs. |

| \*\*Abusive / opt-out messages\*\* | Brand harm / legal breach | Deterministic `STOP` interception calls opt-out immediately and blocks future messages; polite close on abuse. |

