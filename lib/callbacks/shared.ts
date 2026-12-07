/**
 * "Ring mig upp" helpers shared by the website form, the API route and the
 * admin. Pure: no server-only imports, the form bundles this file.
 */

export const CALLBACK_WHEN = ["asap", "today", "evening", "tomorrow"] as const;
export type CallbackWhen = (typeof CALLBACK_WHEN)[number];

/** What the visitor picks (Swedish). */
export const WHEN_LABEL_SV: Record<CallbackWhen, string> = {
  asap: "Så snart som möjligt",
  today: "Idag",
  evening: "Ikväll",
  tomorrow: "Imorgon",
};

/** The same choice for the owner (English). */
export const WHEN_LABEL_EN: Record<CallbackWhen, string> = {
  asap: "As soon as possible",
  today: "Today",
  evening: "This evening",
  tomorrow: "Tomorrow",
};

export const CALLBACK_STATUSES = ["new", "called", "no_answer", "booked", "closed"] as const;
export type CallbackStatus = (typeof CALLBACK_STATUSES)[number];

export const STATUS_LABEL: Record<CallbackStatus, string> = {
  new: "New",
  called: "Called",
  no_answer: "No answer",
  booked: "Booked",
  closed: "Closed",
};

/** Still on Teo's to-do list: never called, or called without an answer. */
export const OPEN_STATUSES: readonly CallbackStatus[] = ["new", "no_answer"];

export function isCallbackWhen(value: unknown): value is CallbackWhen {
  return typeof value === "string" && (CALLBACK_WHEN as readonly string[]).includes(value);
}

export function whenLabelEn(value: string | null | undefined): string {
  return isCallbackWhen(value) ? WHEN_LABEL_EN[value] : value || "—";
}

/**
 * A Swedish phone number as national digits ("0701234567"), or null.
 * Accepts spaces, dashes, dots, brackets, "+46", "0046" and "+46 (0)".
 * Mobile numbers (07…) have 10 digits; landlines 8–10.
 */
export function normalizeSwedishPhone(input: string): string | null {
  const raw = input.trim();
  if (!raw || raw.length > 40) return null;
  if (!/^[\d\s+().\-/]+$/.test(raw)) return null;
  let digits = raw.replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
  if (digits.lastIndexOf("+") > 0) return null;
  if (digits.startsWith("+46")) digits = digits.slice(3);
  else if (digits.startsWith("0046")) digits = digits.slice(4);
  else if (digits.startsWith("+")) return null; // foreign numbers: ask them to call us
  else if (digits.startsWith("0")) digits = digits.slice(1);
  else return null;
  // "+46 070…": the trunk zero typed after the country code.
  if (digits.startsWith("0")) digits = digits.slice(1);
  const national = `0${digits}`;
  if (!/^0[1-9]\d{6,8}$/.test(national)) return null;
  if (national.startsWith("07") && national.length !== 10) return null;
  return national;
}

function groupTail(digits: string): string {
  const parts: string[] = [];
  let rest = digits;
  if (rest.length % 2 === 1) {
    parts.push(rest.slice(0, 3));
    rest = rest.slice(3);
  }
  for (let i = 0; i < rest.length; i += 2) parts.push(rest.slice(i, i + 2));
  return parts.join(" ");
}

/** "0701234567" → "070-123 45 67", "081234567" → "08-123 45 67". */
export function formatSwedishPhone(national: string): string {
  if (national.startsWith("08")) return `08-${groupTail(national.slice(2))}`;
  return `${national.slice(0, 3)}-${groupTail(national.slice(3))}`;
}

/** For tel: links. Works on the stored display form too. */
export function phoneHref(phone: string): string {
  const national = normalizeSwedishPhone(phone);
  if (national) return `tel:+46${national.slice(1)}`;
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
