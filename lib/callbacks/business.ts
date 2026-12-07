/**
 * Business quote requests (/foretag): the rules the form and the API route
 * share. Pure, no imports, so the client form bundles it and
 * `node --test lib/callbacks/business.test.ts` runs it as is.
 *
 * The phone number is checked separately with normalizeSwedishPhone
 * (lib/callbacks/shared.ts), like every other callback.
 */

export const BUSINESS_LIMITS = {
  company: 160,
  name: 120,
  email: 200,
  message: 1500,
  fleetMin: 1,
  fleetMax: 10_000,
} as const;

export const BUSINESS_FIELDS = ["company", "name", "phone", "email", "fleet", "message"] as const;
export type BusinessField = (typeof BUSINESS_FIELDS)[number];

/** What the visitor sees next to a field (Swedish). */
export const BUSINESS_FIELD_ERRORS: Record<BusinessField, string> = {
  company: "Skriv företagets namn.",
  name: "Skriv namnet på den vi ska kontakta.",
  phone: "Skriv ett svenskt telefonnummer, t.ex. 070-123 45 67.",
  email: "Kontrollera e-postadressen.",
  fleet: `Skriv antal bilar som en siffra, ${BUSINESS_LIMITS.fleetMin}–${BUSINESS_LIMITS.fleetMax.toLocaleString("sv-SE")}.`,
  message: `Meddelandet får vara högst ${BUSINESS_LIMITS.message} tecken.`,
};

/**
 * Letters (also å/ä/ö), digits and . _ + ' - before the @; a dotted domain
 * after it. No ? & % = / or spaces, so the address is safe in the admin's
 * mailto: link and in the owner email.
 */
// Built with RegExp(): tsconfig targets ES2017, where a /u literal with \p{…} is refused.
const EMAIL_PATTERN = new RegExp("^[\\p{L}\\p{N}._+'-]+@[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.\\p{L}{2,}$", "u");

/** Single-line text without control characters; empty becomes null. */
export function cleanLine(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return text || null;
}

/** Multi-line text: keeps line breaks (at most one blank line), drops other control characters. */
export function cleanMultiline(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .replace(/[  ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max)
    .trim();
  return text || null;
}

export function isEmail(value: string): boolean {
  return value.length <= BUSINESS_LIMITS.email && EMAIL_PATTERN.test(value);
}

/** "12", " 12 ", "1 200" → number; anything else (or out of range) → null. */
export function parseFleetSize(value: unknown): number | null {
  const text =
    typeof value === "number" ? String(value) : typeof value === "string" ? value.replace(/[\s ]/g, "") : "";
  if (!/^\d{1,6}$/.test(text)) return null;
  const n = Number(text);
  return n >= BUSINESS_LIMITS.fleetMin && n <= BUSINESS_LIMITS.fleetMax ? n : null;
}

export type BusinessDraft = {
  company?: unknown;
  name?: unknown;
  email?: unknown;
  fleet?: unknown;
  message?: unknown;
};

export type BusinessValue = {
  company: string;
  name: string;
  email: string;
  fleetSize: number;
  message: string | null;
};

/**
 * Checks everything but the phone number. Company, contact name, email and
 * number of cars are required; the message is optional. A message longer
 * than the limit is refused (not cut), so nothing the visitor wrote is lost
 * without them knowing.
 */
export function validateBusiness(
  draft: BusinessDraft
): { ok: true; value: BusinessValue } | { ok: false; errors: Partial<Record<BusinessField, string>> } {
  const errors: Partial<Record<BusinessField, string>> = {};

  const company = cleanLine(draft.company, BUSINESS_LIMITS.company + 1);
  if (!company || company.length < 2 || company.length > BUSINESS_LIMITS.company) errors.company = BUSINESS_FIELD_ERRORS.company;

  const name = cleanLine(draft.name, BUSINESS_LIMITS.name + 1);
  if (!name || name.length < 2 || name.length > BUSINESS_LIMITS.name) errors.name = BUSINESS_FIELD_ERRORS.name;

  const email = (cleanLine(draft.email, BUSINESS_LIMITS.email + 1) ?? "").toLowerCase();
  if (!isEmail(email)) errors.email = BUSINESS_FIELD_ERRORS.email;

  const fleetSize = parseFleetSize(draft.fleet);
  if (fleetSize === null) errors.fleet = BUSINESS_FIELD_ERRORS.fleet;

  const rawMessage = typeof draft.message === "string" ? draft.message : "";
  const message = cleanMultiline(rawMessage, BUSINESS_LIMITS.message + 1);
  if (message && message.length > BUSINESS_LIMITS.message) errors.message = BUSINESS_FIELD_ERRORS.message;

  if (Object.keys(errors).length > 0 || !company || !name || fleetSize === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { company, name, email, fleetSize, message } };
}
