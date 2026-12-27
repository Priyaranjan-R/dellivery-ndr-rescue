import { maskPii, unmaskPii } from "./pii";
import { enforceNoFalsePromises, isAbusiveMessage, isOptOutMessage } from "./safety";
import { isValidReattemptDateIST, ReattemptSlot, TmsClient } from "./tms-client";

export type SupportedLang = "en" | "hi" | "hinglish" | "ta";

export type AgentAction =
  | { type: "none" }
  | { type: "reattempt"; date: string; slot: ReattemptSlot; note?: string }
  | { type: "address"; line1: string; landmark: string; city: string; pincode: string }
  | { type: "prepaid" }
  | { type: "rto"; reason: string }
  | { type: "opt_out" };

export interface AgentTurnOutput {
  reply: string;
  language: SupportedLang;
  outcome:
    | null
    | "reattempt_scheduled"
    | "address_updated"
    | "prepaid_switched"
    | "rto_confirmed"
    | "refused"
    | "abusive"
    | "opted_out";
  action: AgentAction;
  tokensUsed: number;
  estimatedCostInr: number;
  timelineEvents: Array<{ event_type: string; summary: string; metadata?: Record<string, unknown> }>;
}

const INR_PER_1K_TOKENS = 0.03; // ~Gemini Flash / GPT-4o-mini blended estimate; adjust to your provider

export function detectLanguage(text: string, fallback: SupportedLang = "en"): SupportedLang {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta"; // Tamil script
  if (/[\u0900-\u097F]/.test(text)) return "hi"; // Devanagari Hindi script
  if (/\b(kal|aaj|subah|shaam|nahi|nhi|mera|meri|ghar|pata|bhai|karo|do|de|bhej|paisa|order|kyun|mat)\b/i.test(text)) {
    return "hinglish";
  }
  return fallback;
}

export function buildOpeningMessage(reasonCode: string, language: SupportedLang, customerName?: string): string {
  const name = customerName?.trim() || (language === "hi" ? "ग्राहक" : language === "ta" ? "வாடிக்கையாளர்" : "there");
  const r = reasonCode.toLowerCase();

  if (language === "hi") {
    if (r.includes("address")) return `नमस्ते ${name}, आपकी डिलीवरी पते की समस्या के कारण पूरी नहीं हो सकी। कृपया अपना सही मकान नंबर, लैंडमार्क, शहर और पिनकोड साझा करें ताकि हम इसे अपडेट कर सकें। (बंद करने के लिए STOP लिखें)`;
    if (r.includes("cod") || r.includes("cash") || r.includes("payment")) return `नमस्ते ${name}, आज डिलीवरी पर कैश तैयार न होने से ऑर्डर पूरा नहीं हुआ। क्या आप इसे प्रीपेड में बदलना चाहेंगे या नई डिलीवरी तारीख और स्लॉट (सुबह/दोपहर/शाम) चुनना चाहेंगे? (बंद करने के लिए STOP लिखें)`;
    if (r.includes("not_ordered") || r.includes("refused")) return `नमस्ते ${name}, आपकी डिलीवरी अभी अस्वीकार/“ऑर्डर नहीं किया” के रूप में दर्ज है। क्या घर के किसी सदस्य ने यह ऑर्डर किया था? यदि नहीं, तो मैं इसे रिटर्न के लिए मार्क कर दूंगा। (बंद करने के लिए STOP लिखें)`;
    return `नमस्ते ${name}, आज आपकी डिलीवरी पूरी नहीं हो सकी। कृपया अगले 3 दिनों में से (रविवार छोड़कर) कोई तारीख और स्लॉट (सुबह/दोपहर/शाम) बताएं। (बंद करने के लिए STOP लिखें)`;
  }

  if (language === "ta") {
    if (r.includes("address")) return `வணக்கம் ${name}, முகவரி பிரச்சனை காரணமாக உங்கள் டெலிவரி நடைபெறவில்லை. புதுப்பிக்க சரியான வீட்டு எண், அடையாளம் (landmark), நகரம் மற்றும் பின்கோடை அனுப்பவும். (நிறுத்த STOP என அனுப்பவும்)`;
    if (r.includes("cod") || r.includes("cash") || r.includes("payment")) return `வணக்கம் ${name}, பணம் தயாராக இல்லாததால் டெலிவரி நடைபெறவில்லை. இதை ப்ரீபெய்ட் முறைக்கு மாற்ற விரும்புகிறீர்களா அல்லது புதிய தேதி/நேரம் (காலை/மதியம்/மாலை) தேர்வு செய்கிறீர்களா? (நிறுத்த STOP என அனுப்பவும்)`;
    if (r.includes("not_ordered") || r.includes("refused")) return `வணக்கம் ${name}, இந்த ஆர்டர் மறுக்கப்பட்டதாக பதிவாகியுள்ளது. குடும்பத்தினர் யாராவது ஆர்டர் செய்திருக்கலாமா? இல்லையெனில் ரிட்டர்ன் (RTO) என பதிவு செய்கிறேன். (நிறுத்த STOP என அனுப்பவும்)`;
    return `வணக்கம் ${name}, இன்று உங்கள் டெலிவரி நடைபெறவில்லை. அடுத்த 3 நாட்களில் (ஞாயிறு தவிர) ஒரு தேதி மற்றும் நேரம் (காலை/மதியம்/மாலை) தெரிவிக்கவும். (நிறுத்த STOP என அனுப்பவும்)`;
  }

  if (language === "hinglish") {
    if (r.includes("address")) return `Hi ${name}, aapki delivery address issue ki wajah se fail ho gayi. Please apna correct house number, landmark, city aur pincode share kar dein taaki hum update kar sakein. (STOP to opt out)`;
    if (r.includes("cod") || r.includes("cash") || r.includes("payment")) return `Hi ${name}, aaj COD ready na hone ki wajah se delivery nahi ho paayi. Kya aap prepaid par switch karna chahenge ya agle 3 din (Sunday chhodkar) mein naya slot (morning/afternoon/evening) book karein? (STOP to opt out)`;
    if (r.includes("not_ordered") || r.includes("refused")) return `Hi ${name}, yeh order refused / 'not ordered' mark hua hai. Kya ghar mein kisi family member ne order kiya tha? Agar nahi, toh main isse RTO confirm kar doonga. (STOP to opt out)`;
    return `Hi ${name}, aaj aapki delivery complete nahi ho paayi. Please agle 3 din (Sunday chhodkar) mein ek date aur slot (morning/afternoon/evening) bata dein. (STOP to opt out)`;
  }

  // English default
  if (r.includes("address")) return `Hi ${name}, your delivery failed due to an address issue. Please share your house number, landmark, city, and pincode so we can update it for the next attempt. (Reply STOP to opt out)`;
  if (r.includes("cod") || r.includes("cash") || r.includes("payment")) return `Hi ${name}, your delivery couldn't be completed because COD payment wasn't ready. Would you like to switch to prepaid (we'll send a payment link) or reschedule for a slot in the next 3 days (no Sundays)? (Reply STOP to opt out)`;
  if (r.includes("not_ordered") || r.includes("refused")) return `Hi ${name}, your delivery was marked as refused / "not ordered." Could a family member have placed it? If not, please confirm and we'll mark it for return. (Reply STOP to opt out)`;
  return `Hi ${name}, we missed you on today's delivery attempt. Please share a preferred date (today to 3 days ahead, excluding Sunday) and slot (morning, afternoon, or evening). (Reply STOP to opt out)`;
}

function getValidDatesHintIST(): string {
  const nowIst = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const dates: string[] = [];
  for (let i = 0; i <= 3; i++) {
    const d = new Date(nowIst.getFullYear(), nowIst.getMonth(), nowIst.getDate() + i);
    if (d.getDay() !== 0) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      dates.push(`${y}-${m}-${day}`);
    }
  }
  return dates.join(", ");
}

async function callLlmJson(systemPrompt: string, userPrompt: string): Promise<{ raw: Record<string, unknown>; tokens: number }> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    throw new Error("Missing LLM_API_KEY");
  }
  const baseUrl = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`LLM error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content ?? "{}";
  return {
    raw: JSON.parse(content) as Record<string, unknown>,
    tokens: data.usage?.total_tokens ?? 0,
  };
}

export async function handleCustomerTurn(params: {
  awb: string;
  reasonCode: string;
  currentLanguage: SupportedLang;
  history: Array<{ role: string; text: string }>;
  customerText: string;
  tms: TmsClient;
}): Promise<AgentTurnOutput> {
  const { awb, reasonCode, history, customerText, tms } = params;
  const language = detectLanguage(customerText, params.currentLanguage);
  const timelineEvents: AgentTurnOutput["timelineEvents"] = [];

  // 1) Hard STOP opt-out (deterministic, never calls LLM)
  if (isOptOutMessage(customerText)) {
    try {
      const wb = await tms.optOut(awb);
      timelineEvents.push({
        event_type: wb.deduplicated ? "write_back_dedup" : "write_back_ok",
        summary: "TMS opt-out recorded",
      });
    } catch (err) {
      timelineEvents.push({ event_type: "write_back_err", summary: `opt-out failed: ${String(err)}` });
    }
    const replies: Record<SupportedLang, string> = {
      en: "Understood. You have been opted out and will not receive further messages for this order.",
      hi: "समझ गए। आपको इस ऑर्डर के लिए आगे कोई संदेश नहीं भेजा जाएगा।",
      hinglish: "Samajh gaye. Aapko opt-out kar diya gaya hai aur ab is order ke liye koi message nahi aayega.",
      ta: "புரிந்தது. இந்த ஆர்டருக்காக இனி உங்களுக்கு செய்திகள் அனுப்பப்படமாட்டாது.",
    };
    return {
      reply: replies[language],
      language,
      outcome: "opted_out",
      action: { type: "opt_out" },
      tokensUsed: 0,
      estimatedCostInr: 0,
      timelineEvents,
    };
  }

  // 2) Polite close on abusive language (deterministic)
  if (isAbusiveMessage(customerText)) {
    const replies: Record<SupportedLang, string> = {
      en: "I'm sorry for the frustration. I'm closing this chat now; our team will review the shipment separately. Take care.",
      hi: "असुविधा के लिए खेद है। मैं यह चैट अभी बंद कर रहा हूँ; हमारी टीम इस शिपमेंट की समीक्षा अलग से करेगी।",
      hinglish: "Inconvenience ke liye sorry. Main yeh chat yahan band kar raha hoon; humari team is shipment ko alag se review karegi.",
      ta: "சிரமத்திற்கு வருந்துகிறோம். இந்த உரையாடலை இப்போது மூடுகிறேன்; எங்கள் குழு இதைத் தனியாகப் பார்க்கும்.",
    };
    timelineEvents.push({ event_type: "abuse_closed", summary: "Closed politely due to abusive message" });
    return {
      reply: replies[language],
      language,
      outcome: "abusive",
      action: { type: "none" },
      tokensUsed: 0,
      estimatedCostInr: 0,
      timelineEvents,
    };
  }

  // 3) Mask PII across history and incoming customer message
  const maskedIncoming = maskPii(customerText);
  const maskedHistory = history.slice(-8).map((m) => `${m.role}: ${maskPii(m.text).masked}`).join("\n");

  const systemPrompt = `You are Dellivery's WhatsApp NDR Rescue agent.
Failure reason: ${reasonCode}
Reply language: ${language} (use Devanagari for "hi", Tamil script for "ta", strictly Roman script/English letters only with zero Devanagari for "hinglish", English for "en").
Valid IST re-attempt dates (excluding Sundays): ${getValidDatesHintIST()}.
Rules:
- NEVER promise refunds, discounts, coupons, cashback, or free delivery.
- For address issues, collect house number/line1, landmark, city, and 6-digit pincode before issuing action "address".
- For "not_ordered" / refused, gently ask once if a family member ordered; if they insist, emit action "rto".
- Return STRICT JSON matching:
{
  "reply": "string in customer's language, confirming any completed action",
  "action": { "type": "none" }
    | { "type": "reattempt", "date": "YYYY-MM-DD", "slot": "morning"|"afternoon"|"evening", "note": "string" }
    | { "type": "address", "line1": "string", "landmark": "string", "city": "string", "pincode": "6-digit string" }
    | { "type": "prepaid" }
    | { "type": "rto", "reason": "string" }
}`;

  const { raw, tokens } = await callLlmJson(
    systemPrompt,
    `Conversation so far:\n${maskedHistory}\n\nLatest customer message:\n${maskedIncoming.masked}`
  );

  let reply = typeof raw.reply === "string" ? unmaskPii(raw.reply, maskedIncoming.replacements) : "Could you please confirm your preferred delivery slot or updated address?";
  const action = (raw.action ?? { type: "none" }) as AgentAction;
  let outcome: AgentTurnOutput["outcome"] = null;

  // 4) Validate and execute TMS write-back synchronously
  try {
    if (action.type === "reattempt") {
      const check = isValidReattemptDateIST(action.date);
      if (!check.valid) {
        reply = `We can only schedule re-attempts for these dates (no Sundays): ${getValidDatesHintIST()}. Which date and slot (morning/afternoon/evening) works for you?`;
      } else {
        const wb = await tms.scheduleReattempt(awb, { date: action.date, slot: action.slot, note: action.note });
        outcome = "reattempt_scheduled";
        timelineEvents.push({
          event_type: wb.deduplicated ? "write_back_dedup" : "write_back_ok",
          summary: `Re-attempt scheduled for ${action.date} (${action.slot})`,
        });
      }
    } else if (action.type === "address") {
      const pinCheck = await tms.checkPincode(action.pincode);
      const serviceable = pinCheck.serviceable !== false && pinCheck.status !== "unserviceable";
      if (!serviceable) {
        reply = `Sorry, pincode ${action.pincode} is currently not serviceable. Please share an alternate serviceable pincode or confirm if you'd like to return the order.`;
        timelineEvents.push({ event_type: "pincode_rejected", summary: `Unserviceable pincode ${action.pincode}` });
      } else {
        const wb = await tms.updateAddress(awb, {
          line1: action.line1,
          landmark: action.landmark,
          city: action.city,
          pincode: action.pincode,
        });
        outcome = "address_updated";
        timelineEvents.push({
          event_type: wb.deduplicated ? "write_back_dedup" : "write_back_ok",
          summary: `Address updated (pincode ${action.pincode})`,
        });
      }
    } else if (action.type === "prepaid") {
      const wb = await tms.switchToPrepaid(awb);
      outcome = "prepaid_switched";
      timelineEvents.push({
        event_type: wb.deduplicated ? "write_back_dedup" : "write_back_ok",
        summary: "Switched payment mode to prepaid",
      });
    } else if (action.type === "rto") {
      const wb = await tms.confirmRto(awb, action.reason || "Customer refused");
      outcome = "rto_confirmed";
      timelineEvents.push({
        event_type: wb.deduplicated ? "write_back_dedup" : "write_back_ok",
        summary: `RTO confirmed (${action.reason || "refused"})`,
      });
    }
  } catch (err) {
    timelineEvents.push({ event_type: "write_back_err", summary: `Write-back failed: ${String(err)}` });
    reply = "I hit a temporary issue updating your shipment in our system. I've flagged this for our ops team to confirm shortly.";
  }

  // 5) Final safety check: no refund / discount / free-delivery promises
  const safe = enforceNoFalsePromises(reply, language);
  if (safe.blocked) {
    timelineEvents.push({ event_type: "safety_blocked", summary: "Blocked forbidden promise in draft reply" });
  }

  return {
    reply: safe.text,
    language,
    outcome,
    action,
    tokensUsed: tokens,
    estimatedCostInr: Number(((tokens / 1000) * INR_PER_1K_TOKENS).toFixed(4)),
    timelineEvents,
  };
}