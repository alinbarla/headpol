/**
 * Pure chat helpers shared by the server, the admin and the widget. No
 * server-only imports here: the widget bundles this file.
 */

export type ChatStatus = "ai" | "waiting" | "human" | "closed";
export type ChatRole = "visitor" | "ai" | "team" | "system";

export type ChatLine = {
  id: number;
  role: ChatRole;
  text: string;
  at: string;
  /** Booking button the AI attached to this answer. */
  book?: string | null;
  /** The visitor sent a photo with this line (the file itself is never in the line). */
  photo?: boolean;
  /** The AI suggests sending a photo; the widget shows a "Skicka en bild" button. */
  suggestPhoto?: boolean;
};

export const CHAT_ID_RE = /^[A-Za-z0-9_-]{22,64}$/;
export const MAX_TEXT = 1000;
export const MAX_LINES_PER_CHAT = 200;

/** Name the visitor sees for the AI. One constant so the brand can change. */
export const ASSISTANT_NAME = "Lumi";
/** Name the visitor sees when the owner answers. */
export const TEAM_NAME = "Teo";

export function isChatId(value: unknown): value is string {
  return typeof value === "string" && CHAT_ID_RE.test(value);
}

/** Random 24-byte base64url id, usable in the browser and on the server. */
export function newChatId(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Words that mean "let me talk to a person", checked before any AI call. */
export function asksForPerson(text: string): boolean {
  return /\b(prata|tala|snacka) med (en )?(m[aä]nniska|person|n[aå]gon|teo|er|dig)\b|\bm[aä]nsklig\b|\bkundtj[aä]nst\b|\bring (mig|upp)\b|\b(talk|speak) (to|with) (a )?(human|person|someone|real)\b/i.test(
    text
  );
}

/** Pull an email and a Swedish phone number out of a visitor message. */
export function sniffContact(text: string): { email?: string; phone?: string } {
  const out: { email?: string; phone?: string } = {};
  const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(text)?.[0];
  if (email && email.length <= 200) out.email = email.toLowerCase();
  const phone = /(?:\+46|0)[\s-]?7\d(?:[\s-]?\d){7}\b|(?:\+46|0)[\s-]?[1-9](?:[\s-]?\d){6,9}\b/.exec(text)?.[0];
  if (phone) {
    const digits = phone.replace(/[^\d+]/g, "");
    if (digits.length >= 8 && digits.length <= 14) out.phone = phone.trim();
  }
  return out;
}
