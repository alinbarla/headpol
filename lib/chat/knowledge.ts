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
import {
  DEFAULT_GIFT_CARD_SETTINGS,
  getGiftCardSettings,
  type GiftCardSettings,
} from "@/lib/giftcards/settings";
import { TEAM_NAME } from "@/lib/chat/core";
import { COMBO_SAVINGS_ORE, PRODUCT_LIST, PRODUCTS } from "@/lib/products";
import { DEFAULT_SLOT_DEAL_SETTINGS, type SlotDealSettings } from "@/lib/slotDeals/rule";
import { getSlotDealSettings } from "@/lib/slotDeals/settings";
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

function months(days: number): string {
  const n = Math.max(1, Math.round(days / 30.4));
  return n === 1 ? "1 månad" : `${n} månader`;
}

/** Gift cards, "Ge bort-kort", thank-you cards and "Ring mig upp", from the owner's settings. */
function giftAndCallbackKnowledge(gift: GiftCardSettings): string {
  const lines: string[] = [
    `- Presentkort går att köpa till valfritt belopp (100–20 000 kr) och gäller i ${months(gift.paidValidDays)}. Ingen betalning online: ett presentkort kan läggas till på ett jobb och betalas tillsammans med jobbet efter utfört arbete, eller så ordnar man betalningen med ${TEAM_NAME}. Mer information och en förfrågan finns på sidan /presentkort.`,
  ];
  if (gift.giveawayEnabled) {
    lines.push(
      `- Ge bort-kort: efter varje utfört jobb får kunden ett Ge bort-kort värt ${kr(gift.giveawayValueOre)} på e-post, att ge till en vän. Vännen får ${kr(gift.giveawayValueOre)} rabatt på sitt första jobb. Kortet gäller bara för nya kunder (inte för den som gav bort det) och i ${months(gift.giveawayValidDays)}.`
    );
  }
  if (gift.rewardEnabled) {
    lines.push(
      `- Tack-kort: när ett Ge bort-kort eller presentkort används och det jobbet är utfört, får den som gav bort eller köpte kortet ett tackkort värt upp till ${kr(gift.rewardValueOre)}, dock högst det belopp kortet drog av på jobbet (giltigt i ${months(gift.rewardValidDays)}), t.ex. till PPF-skydd för de nypolerade strålkastarna, familjens andra bil eller att ge vidare.`
    );
  }
  lines.push(
    "- Koden (formatet SP-XXXX-XXXX) skrivs in i bokningsformuläret när man bokar. Kortets värde dras av från priset och resten betalas efter jobbet. En kod per bokning; restvärde på ett presentkort finns kvar på kortet.",
    `- Du kan inte kontrollera en kod eller ett saldo. Gäller frågan ett visst kort: lämna över till ${TEAM_NAME}.`
  );
  return `## Presentkort, Ge bort-kort och Tack-kort
${lines.join("\n")}

## Ring mig upp
Besökaren kan be ${TEAM_NAME} ringa upp: välj "Ring mig upp" i chattens meny (⋮ uppe till höger) och fyll i telefonnummer och när det passar (så snart som möjligt, idag, ikväll eller imorgon). Det finns också en knapp "Ring mig upp" bredvid bokningsknapparna på sidorna. Lova aldrig när ${TEAM_NAME} ringer.

## Skicka en bild
Besökaren kan skicka en bild på strålkastarna: kameraikonen vid meddelanderutan, "Skicka en bild" i chattens meny (⋮) eller knappen du själv visar. Bilden är alltid frivillig. Den går direkt till ${TEAM_NAME}, som tittar på den själv, och chatten lämnas då över till honom. Du kan inte se bilder. Bilden förminskas i besökarens webbläsare och platsdata tas bort innan den skickas; bara ${TEAM_NAME} ser den. Föreslå en bild bara när besökaren är osäker på om polering hjälper. Lova aldrig en svarstid.
`;
}

/** One-click PPF add-on and the "Lediga tider i veckan" slot deal, from the catalog and the owner's settings. */
function bookingExtrasKnowledge(deal: SlotDealSettings): string {
  const addOn = PRODUCTS["polering-ppf"].priceOre - PRODUCTS.polering.priceOre;
  const lines = [
    `- PPF-tillval: när man väljer Polering i bokningen kan man med ett klick lägga till PPF-folie (${kr(addOn)} extra, totalt ${kr(PRODUCTS["polering-ppf"].priceOre)} för Polering + PPF). Det är ${kr(COMBO_SAVINGS_ORE)} billigare än att köpa båda var för sig. Hitta aldrig på andra priser.`,
  ];
  if (deal.enabled) {
    lines.push(
      `- Tidsrabatt: en tid på en dag utan andra bokningar, tidigast ${deal.minDaysAhead} och senast ${deal.maxDaysAhead} dagar fram, ger ${kr(deal.amountOre)} rabatt. Sådana tider märks "−${kr(deal.amountOre)}" under "Lediga tider i veckan" i bokningen. Idag och i morgon gäller ordinarie pris. Rabatten dras av före ett eventuellt presentkort. Lova aldrig rabatt på en viss tid; det är bokningen som visar om den gäller.`
    );
  }
  return `## Tillval och rabatter i bokningen
${lines.join("\n")}
`;
}

export function staticKnowledge(
  rules: BookingRules,
  gift: GiftCardSettings = DEFAULT_GIFT_CARD_SETTINGS,
  deal: SlotDealSettings = DEFAULT_SLOT_DEAL_SETTINGS
): string {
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

${giftAndCallbackKnowledge(gift)}
${bookingExtrasKnowledge(deal)}
## Besiktning
- Sidan /stralkastare-besiktning förklarar vad besiktningen kontrollerar på strålkastarna och vad polering fixar.
- Står det efterkontroll på protokollet (bedömning 2) är tiden normalt en månad, en vecka om bilen har underkänts vid fler än två kontrollbesiktningar i följd. Sista dagen står på protokollet. Görs efterkontrollen inte i tid får bilen körförbud (Transportstyrelsen). 2x är en enkel brist: den ska åtgärdas men kräver ingen efterkontroll, om det inte är fem eller fler eller samma brist finns kvar vid nästa besiktning.
- Polering hjälper när felet sitter i glasets yta: gula, matta eller grumliga glas som ger svagt eller utspritt ljus. Polering hjälper inte mot sprickor, imma eller vatten på insidan, felinställning, trasig lampa eller skadad reflektor.
- Lova aldrig att bilen går igenom efterkontrollen. Är besökaren osäker: föreslå en bild på strålkastarna (frivilligt).
- Säg inget om besiktningsregler utöver det här; hänvisa till protokollet eller Transportstyrelsen.

## Företagskunder
- Bilhandlare, biluthyrare, taxibolag och företag med servicebilar: sidan /foretag. Vi kommer till företaget och polerar flera bilar under samma besök.
- Det finns inga fasta företagspriser. Företaget får ett pris för hela flottan i en offert. Nämn inga siffror och ingen rabatt.
- Hänvisa till formuläret "Begär offert" på /foretag, eller "Ring mig upp" / telefon. Lova aldrig när Teo hör av sig.

## Vanliga frågor (svaren är godkända av företaget)
${faq}
`;
}

let cache: { text: string; at: number } | null = null;

export async function knowledge(): Promise<string> {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.text;
  const [rules, gift, deal] = await Promise.all([
    getBookingRules(),
    getGiftCardSettings(),
    getSlotDealSettings(),
  ]);
  const text = staticKnowledge(rules, gift, deal);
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
