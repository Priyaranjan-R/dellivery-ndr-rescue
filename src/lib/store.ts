import { SupportedLang } from "./agent";

export interface StoredConversation {
  id: string;
  awb: string;
  tmsApiKey: string;
  reasonCode: string;
  language: SupportedLang;
  status: "active" | "resolved" | "rto" | "opted_out" | "human_takeover";
  outcome: string | null;
  messages: Array<{ role: "customer" | "agent" | "human_ops"; text: string; masked: string; at: string }>;
  timeline: Array<{ event_type: string; summary: string; at: string }>;
  totalTokens: number;
  estimatedCostInr: number;
  createdAt: string;
}

const globalForStore = globalThis as unknown as { __ndrConversations?: Map<string, StoredConversation> };
export const conversationsStore = (globalForStore.__ndrConversations ??= new Map<string, StoredConversation>());