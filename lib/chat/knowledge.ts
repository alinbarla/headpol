import "server-only";

import sv from "@/messages/sv.json";
import {
  applyDailyBookingCaps,
  buildAvailabilityMap,
  type BookingRules,
} from "@/lib/availability";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  fromDbTime,
  slotKey,
  SLOT_OCCUPYING_STATUSES,
} from "@/lib/booking";
import { getAvailabilityOverrides, getBookingRules } from "@/lib/bookingRules";
import { PRODUCT_LIST } from "@/lib/products";
import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";
import { addDaysToDateKey, formatDateKey, slotIsPast, stockholmDateKey } from "@/lib/time";

/**
 * What the assistant may say, built from the same sources the website renders
 * (catalog, FAQ, contact constants), so the chat can never quote an old price.
 * The static part is the cached system prompt; open times are added per turn.
 */

function kr(ore: number): string {
  return `${Math.round(ore / 100)} kr`;
}

function hh(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

const DAY_NAMES: Record<number, string> = {
  0: "söndag",
  1: "måndag",
  2: "tisdag",
  3: "onsdag",
  4: "torsdag",
  5: "fredag",
  6: "lördag",
};

export function staticKnowledge(rules: BookingRules): string {
  const products = PRODUCT_LIST.map(
    (p) =>
      `- ${p.nameSv} (id: ${p.id}): ${kr(p.priceOre)} per par (ordinarie ${kr(p.listPriceOre)}), inklusive moms. ${p.shortSv}.`
  ).join("\n");

  const days = [...rules.weekdays]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((d) => DAY_NAMES[d])
    .join(", ");

  const faq = sv.faq.items
    .map((item) => `F: ${item.question}\nS: ${item.answer}`)
    .join("\n\n");

  const trust = sv.trust.items.map((item) => `- ${item.title}: ${item.description}`).join("\n");
  const benefits = sv.benefits.items.map((item) => `- ${item.title}: ${item.description}`).join("\n");

  return `# Strålkastarpolering.se — fakta

Företaget: Strålkastarpolering, Stockholm. Mobil service: vi kommer till kundens adress (uppfart, garage eller arbetsplats) i Stockholms län. Ägare och tekniker: Teo.
Telefon: ${CONTACT_PHONE_DISPLAY}. E-post: ${CONTACT_EMAIL}.
Betalning: kunden betalar efter utfört jobb (ingen förskottsbetalning vid bokning).

## Tjänster och fasta priser
${products}
Polering ingår alltid med UV-keramiskt skydd och 12 månaders garanti.

## Område
${sv.serviceArea.subtitle}
${sv.serviceArea.note}
Vid bokning anger kunden postnummer; utanför området går det inte att boka online.

## Öppettider för bokning
Dagar: ${days}. Måndag–fredag ${hh(rules.startHour)}–${hh(rules.endHour)}. Lördag ${hh(rules.saturdayStartHour)}–${hh(rules.saturdayEndHour)}. Söndag ${hh(rules.sundayStartHour)}–${hh(rules.sundayEndHour)}.
Bokning sker online på webbplatsen: välj tjänst, datum och tid, fyll i namn, e-post, telefon, adress och postnummer. Bekräftelse kommer på e-post.

## Därför väljer kunder oss
${trust}
${benefits}

## Vanliga frågor (svaren är godkända av företaget)
${faq}
`;
}

let cache: { text: string; at: number } | null = null;

export async function knowledge(): Promise<string> {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.text;
  const rules = await getBookingRules();
  const text = staticKnowledge(rules);
  cache = { text, at: Date.now() };
  return text;
}

/**
 * The next few bookable times, for a "när kan ni komma?" question. Same rules
 * as the booking picker (overrides, daily caps, taken slots). Never a promise:
 * the prompt tells the model the picker is the source of truth.
 */
export async function nextOpenTimes(limit = 6): Promise<string[]> {
  try {
    const rules = await getBookingRules();
    const today = stockholmDateKey();
    const to = addDaysToDateKey(today, Math.min(rules.horizonDays, 21));
    const overrides = await getAvailabilityOverrides(today, to);
    const availability = buildAvailabilityMap(today, to, rules, overrides);
    const { data } = await withSupabaseTimeout(
      getSupabaseAdminClient()
        .from("bookings")
        .select("booking_date, booking_time, hold_expires_at")
        .gte("booking_date", today)
        .lte("booking_date", to)
        .in("status", [...SLOT_OCCUPYING_STATUSES])
    );
    const now = Date.now();
    const booked = ((data ?? []) as Array<{ booking_date: string; booking_time: string; hold_expires_at: string | null }>)
      .filter((row) => !(row.hold_expires_at && new Date(row.hold_expires_at).getTime() <= now))
      .map((row) => slotKey(row.booking_date, fromDbTime(row.booking_time)));
    const taken = new Set(applyDailyBookingCaps(availability, booked, rules));
    const out: string[] = [];
    for (const date of Object.keys(availability).sort()) {
      for (const time of availability[date] ?? []) {
        if (taken.has(slotKey(date, time)) || slotIsPast(date, time)) continue;
        out.push(`${formatDateKey(date, "sv")} kl. ${time}`);
        break; // one per day reads better than six times on the same evening
      }
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  }
}
