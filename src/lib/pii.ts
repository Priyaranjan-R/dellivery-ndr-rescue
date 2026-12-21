export interface MaskResult {
  masked: string;
  replacements: Record<string, string>;
}

const PHONE_RE = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;

export function maskPii(text: string): MaskResult {
  const replacements: Record<string, string> = {};
  let counter = 0;

  const swap = (match: string, label: string) => {
    const token = `[${label}_${++counter}]`;
    replacements[token] = match;
    return token;
  };

  const masked = text
    .replace(EMAIL_RE, (m) => swap(m, "EMAIL"))
    .replace(PHONE_RE, (m) => swap(m, "PHONE"))
    .replace(AADHAAR_RE, (m) => swap(m, "ID"));

  return { masked, replacements };
}

export function unmaskPii(text: string, replacements: Record<string, string>): string {
  let out = text;
  for (const [token, raw] of Object.entries(replacements)) {
    out = out.replaceAll(token, raw);
  }
  return out;
}
