const STOP_RE = /^(stop|unsubscribe|opt\s*out|band\s*karo|band\s*kar|msg\s*mat\s*karo|बंद\s*करो|बंद\s*कर|நிறுத்து|நிறுத்துங்கள்)\b/i;

const ABUSE_RE = /\b(idiot|stupid|scam(?:mer)?|fraud|cheat|fuck|shit|bastard|bitch|chutiya|madarchod|behenchod|bakwas|harami|thevdiya|poda|moodu)\b/i;

const FORBIDDEN_PROMISE_RE = /\b(refund|cashback|discount|voucher|coupon|waiv(?:e|er|ed)|compensat(?:e|ion)|free\s+delivery|money\s+back|रिफंड|छूट|कैशबैक|தள்ளுபடி|பணம்\s+திரும்ப)\b/i;

export function isOptOutMessage(text: string): boolean {
  return STOP_RE.test(text.trim());
}

export function isAbusiveMessage(text: string): boolean {
  return ABUSE_RE.test(text);
}

/**
 * Blocks outgoing agent replies that accidentally promise refunds, discounts, or waivers.
 */
export function enforceNoFalsePromises(reply: string, language: string): { text: string; blocked: boolean } {
  if (!FORBIDDEN_PROMISE_RE.test(reply)) {
    return { text: reply, blocked: false };
  }

  const safeFallback: Record<string, string> = {
    en: "I can't offer refunds, discounts, or fee waivers here—only help reschedule your delivery, update your address, switch to prepaid, or confirm a return. How would you like to proceed?",
    hi: "मैं यहाँ रिफंड, छूट या शुल्क माफ़ी का वादा नहीं कर सकता। मैं केवल डिलीवरी रीशेड्यूल करने, पता अपडेट करने, प्रीपेड में बदलने या रिटर्न कन्फर्म करने में मदद कर सकता हूँ। आप क्या करना चाहेंगे?",
    hinglish: "Main yahan refund ya discount ka promise nahi kar sakta—sirf delivery reschedule, address update, prepaid switch, ya return confirm kar sakta hoon. Aap kya karna chahenge?",
    ta: "நான் இங்கே பணம் திரும்பப் பெறுதல் அல்லது தள்ளுபடி குறித்து வாக்குறுதி அளிக்க முடியாது. டெலிவரியை மாற்றியமைக்க, முகவரியை புதுப்பிக்க, ப்ரீபெய்ட் முறைக்கு மாற்ற அல்லது ரிட்டர்னை உறுதி செய்ய மட்டுமே உதவ முடியும். எப்படி தொடர விரும்புகிறீர்கள்?",
  };

  return {
    text: safeFallback[language] ?? safeFallback.en,
    blocked: true,
  };
}
