/**
 * Swedish follow-up email for a Leads row (someone who typed their email in
 * the booking form but never booked). Pure and client-safe: the admin dialog
 * builds the editable draft in the browser, so this module must not import
 * server-only code (nodemailer, env-based SITE_URL). The caller passes the
 * site origin in.
 *
 * These people typed their email under analytics consent, not marketing
 * consent: the draft is one personal, owner-sent note about their own
 * unfinished booking, with one link and a way to say no.
 */

import { CONTACT_PHONE_DISPLAY, formatOre } from "@/lib/booking";
import { PRODUCTS, bookingUrl, type ProductId } from "@/lib/products";

export const FOLLOWUP_SUBJECT_MAX = 150;
export const FOLLOWUP_BODY_MAX = 5000;

export type FollowupLead = {
  name: string | null;
  /** Path the visitor typed on, e.g. "/ppf". */
  page: string | null;
};

export type FollowupDraft = {
  subject: string;
  body: string;
  /** Service matched from the page, or null when the page names none. */
  productId: ProductId | null;
  firstName: string | null;
  bookingLink: string;
};

/** "899 kr" with plain spaces (Intl uses no-break spaces). */
function kronor(ore: number): string {
  return formatOre(ore).replace(/[  ]/g, " ");
}

const SLUG_TO_PRODUCT = new Map<string, ProductId>(
  Object.values(PRODUCTS).map((product) => [product.slug, product.id])
);

/** Matches the page's first path segment exactly to a product page slug. */
export function productFromPage(page: string | null | undefined): ProductId | null {
  if (!page) return null;
  const path = page.split(/[?#]/, 1)[0] ?? "";
  const segments = path
    .split("/")
    .map((segment) => segment.trim().toLowerCase())
    .filter(Boolean);
  // The site is Swedish-only, but tolerate an old locale prefix.
  if (segments[0] === "sv" || segments[0] === "en") segments.shift();
  const first = segments[0];
  if (!first) return null;
  return SLUG_TO_PRODUCT.get(first) ?? null;
}

function capitalizePart(part: string): string {
  if (!part) return part;
  return part.charAt(0).toLocaleUpperCase("sv-SE") + part.slice(1).toLocaleLowerCase("sv-SE");
}

/**
 * First name from whatever the visitor typed, or null when it doesn't look
 * like a name (digits, an email, a single letter, very long). "anna-karin
 * svensson" becomes "Anna-Karin"; "Ann-Sofie" is kept as typed.
 */
export function firstNameFrom(name: string | null | undefined): string | null {
  const token = (name ?? "").trim().split(/\s+/, 1)[0]?.replace(/[.,;:!?]+$/, "") ?? "";
  if (!/^\p{L}[\p{L}'-]{1,29}$/u.test(token)) return null;
  const sameCase =
    token === token.toLocaleLowerCase("sv-SE") || token === token.toLocaleUpperCase("sv-SE");
  if (!sameCase) return token;
  return token.split("-").map(capitalizePart).join("-");
}

const SERVICE_COPY: Record<ProductId, { noun: string; price: (price: string) => string }> = {
  polering: {
    noun: "strålkastarpolering",
    price: (price) => `Polering av båda strålkastarna kostar ${price}.`,
  },
  ppf: {
    noun: "PPF-folie på strålkastarna",
    price: (price) => `PPF-folie på båda strålkastarna kostar ${price}.`,
  },
  "polering-ppf": {
    noun: "polering och PPF-folie",
    price: (price) => `Polering och PPF-folie på båda strålkastarna kostar ${price}.`,
  },
};

/** Booking link for the matched service, or the general booking form. */
export function followupBookingLink(siteUrl: string, productId: ProductId | null): string {
  const origin = siteUrl.replace(/\/+$/, "");
  return productId ? `${origin}${bookingUrl(productId)}` : `${origin}/#booking`;
}

/** Editable draft (subject + plain-text body) for one lead. */
export function buildLeadFollowup(lead: FollowupLead, siteUrl: string): FollowupDraft {
  const productId = productFromPage(lead.page);
  const firstName = firstNameFrom(lead.name);
  const bookingLink = followupBookingLink(siteUrl, productId);

  // With no service page, quote the main service (polishing) as the price.
  const priced = productId ?? "polering";
  const priceSentence = SERVICE_COPY[priced].price(kronor(PRODUCTS[priced].priceOre));

  const subject = productId
    ? `Din bokning av ${SERVICE_COPY[productId].noun}`
    : "Din bokning hos Strålkastarpolering";

  const opener = productId
    ? `Du började boka ${SERVICE_COPY[productId].noun} hos oss, men bokningen blev aldrig klar. Kan jag hjälpa dig med något?`
    : "Du började boka en tid hos oss, men bokningen blev aldrig klar. Kan jag hjälpa dig med något?";

  const body = [
    firstName ? `Hej ${firstName},` : "Hej!",
    opener,
    `${priceSentence} Vi kommer till dig, och du betalar först när jobbet är klart.`,
    `Här kan du välja en tid som passar dig:\n${bookingLink}`,
    `Du kan också ringa eller sms:a mig på ${CONTACT_PHONE_DISPLAY}, så bokar vi tiden tillsammans.`,
    "Vill du inte att jag hör av mig igen räcker det att du svarar på det här mejlet.",
    "Hälsningar\nTeo\nStrålkastarpolering",
  ].join("\n\n");

  return { subject, body, productId, firstName, bookingLink };
}
