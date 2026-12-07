/**
 * Gift card codes: `SP-XXXX-XXXX` from an alphabet without look-alikes
 * (no 0/O, 1/I). 32 symbols, 8 positions: 2^40 ≈ 1.1 trillion codes, so with
 * rate-limited checks they cannot be guessed. Pure: works in Node and browsers.
 */

export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_PATTERN = /^SP-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

/** A fresh random code. 32 divides 256, so `byte & 31` is unbiased. */
export function generateGiftCardCode(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  let body = "";
  for (const byte of bytes) body += CODE_ALPHABET[byte & 31];
  return `SP-${body.slice(0, 4)}-${body.slice(4)}`;
}

/**
 * Accepts what people type ("sp abcd 2345", "SPABCD2345", "abcd-2345") and
 * returns the canonical code, or null when it cannot be one of ours.
 */
export function normalizeGiftCardCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let compact = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (compact.length === 10 && compact.startsWith("SP")) compact = compact.slice(2);
  if (compact.length !== 8) return null;
  for (const char of compact) {
    if (!CODE_ALPHABET.includes(char)) return null;
  }
  const code = `SP-${compact.slice(0, 4)}-${compact.slice(4)}`;
  return CODE_PATTERN.test(code) ? code : null;
}

/**
 * "SP-••••-2345": enough for the customer or the owner to recognise a card,
 * not enough to use it. For pages, logs and the audit log.
 */
export function maskGiftCardCode(code: string | null | undefined): string {
  const normalized = normalizeGiftCardCode(code);
  if (!normalized) return "SP-••••-••••";
  return `SP-••••-${normalized.slice(-4)}`;
}

export function isGiftCardCode(value: unknown): value is string {
  return typeof value === "string" && CODE_PATTERN.test(value);
}
