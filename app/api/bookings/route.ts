import { after, NextResponse } from "next/server";
import {
  classifyAcquisition,
  type AttributionInput,
} from "@/lib/attribution/classify";
import {
  applyDailyBookingCaps,
  bookingCountsByDate,
  buildAvailabilityMap,
  isDateAtBookingCap,
  isSlotOpen,
  type AvailabilityMap,
  type BookingRules,
} from "@/lib/availability";
import { fromDbTime, slotKey, toDbTime, SLOT_OCCUPYING_STATUSES } from "@/lib/booking";
import { getAvailabilityOverrides, getBookingRules } from "@/lib/bookingRules";
import {
  notifyBookingConfirmed,
  notifyOwnerBooking,
  parseBookingContact,
} from "@/lib/bookingNotify";
import {
  checkCodeForBooking,
  releaseReservationForBooking,
  reserveCode,
} from "@/lib/giftcards/engine";
import { REFUSAL_LABELS_EN } from "@/lib/giftcards/rules";
import { getProduct } from "@/lib/products";
import { slotDealAmountOre } from "@/lib/slotDeals/rule";
import { getSlotDealSettings } from "@/lib/slotDeals/settings";
import { pushToOwner } from "@/lib/push";
import { GIFT_RATE_MESSAGE, giftGate } from "@/app/api/giftcards/_lib/guard";
import { bookingConfirmationPath } from "@/lib/routes";
import { addDaysToDateKey, stockholmDateKey } from "@/lib/time";
import { clientIpFromRequest } from "@/lib/analytics/rateLimit";
import { visitorGeo, type VisitorGeo } from "@/lib/geo";
import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

export type BookingsGetResponse = {
  /** Slot keys already taken, in `YYYY-MM-DDTHH:MM` form. */
  slots: string[];
  /** Open slot times per date. Dates absent from the map are closed. */
  availability: AvailabilityMap;
  rules: BookingRules;
  /**
   * The slot deal: the discount in öre and the open dates it applies to. Left
   * out when the bookings could not be read (every day would look empty).
   */
  deal?: { amountOre: number; dates: string[] };
  error?: string;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const [rules, dealSettings] = await Promise.all([
    getBookingRules(),
    getSlotDealSettings(),
  ]);

  const today = stockholmDateKey();
  const from = normalizeDateKey(searchParams.get("from")) ?? today;
  const to =
    normalizeDateKey(searchParams.get("to")) ??
    addDaysToDateKey(today, rules.horizonDays);

  try {
    const overrides = await getAvailabilityOverrides(from, to);
    const availability = buildAvailabilityMap(from, to, rules, overrides);

    const supabase = getSupabaseAdminClient();
    const { data, error } = await withSupabaseTimeout(
      supabase
        .from("bookings")
        .select("booking_date, booking_time, hold_expires_at")
        .gte("booking_date", from)
        .lte("booking_date", to)
        .in("status", [...SLOT_OCCUPYING_STATUSES])
    );

    if (error) {
      // Dead/unreachable Supabase should not block the marketing page.
      return NextResponse.json(
        { slots: [], availability, rules, error: error.message },
        { status: 200 }
      );
    }

    const rows = (data ?? []) as Array<{
      booking_date: string;
      booking_time: string;
      hold_expires_at: string | null;
    }>;

    const now = Date.now();
    const isLapsed = (row: (typeof rows)[number]) =>
      Boolean(
        row.hold_expires_at && new Date(row.hold_expires_at).getTime() <= now
      );

    // Older pending rows can be left behind with a lapsed hold. Treat the slot
    // as free as soon as the hold lapses rather than waiting for cron.
    const booked = rows
      .filter((row) => !isLapsed(row))
      .map((row) => slotKey(row.booking_date, fromDbTime(row.booking_time)));

    // Weekday/weekend daily caps: once the max jobs for that day are held,
    // remaining open hours are returned as unavailable so the picker strikes
    // them out without removing them from the schedule.
    const slots = applyDailyBookingCaps(availability, booked, rules);

    // Slot deal: open days with no active booking inside the deal window. The
    // same rule the booking route applies, so the picker never promises more.
    const dealNow = new Date();
    const bookedPerDate = bookingCountsByDate(booked);
    const dealDates = Object.keys(availability).filter(
      (dateKey) =>
        slotDealAmountOre({
          date: dateKey,
          now: dealNow,
          hasActiveBooking: (bookedPerDate.get(dateKey) ?? 0) > 0,
          settings: dealSettings,
        }) > 0
    );

    // Vercel Hobby cannot run the 5-minute release cron, so tidy up here
    // instead. Only fires when a lapsed hold was actually observed, and never
    // blocks the response.
    if (rows.some(isLapsed)) {
      after(() => sweepExpiredHolds());
    }

    return NextResponse.json({
      slots,
      availability,
      rules,
      deal: { amountOre: dealSettings.amountOre, dates: dealDates },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { slots: [], availability: {}, rules, error: message },
      { status: 200 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      date?: string;
      time?: string;
      name?: string;
      email?: string;
      phone?: string;
      address?: string;
      postalCode?: string;
      locale?: string;
      withdrawalConsent?: boolean;
      serviceId?: string;
      /** Optional gift card code ("SP-XXXX-XXXX"); applied server-side only. */
      giftCode?: string;
      attribution?: Partial<AttributionInput> | null;
      analyticsSessionId?: string | null;
    };

    const { date, time } = body;
    const contact = parseBookingContact(body);

    if ("error" in contact) {
      return NextResponse.json(
        { error: contact.error },
        { status: contact.error === "OUT_OF_SERVICE_AREA" ? 422 : 400 }
      );
    }

    if (!date || !time) {
      return NextResponse.json(
        { error: "Missing date or time" },
        { status: 400 }
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      return NextResponse.json(
        { error: "Invalid date or time format" },
        { status: 400 }
      );
    }

    const rules = await getBookingRules();
    const today = stockholmDateKey();
    const horizon = addDaysToDateKey(today, rules.horizonDays);

    if (date < today || date > horizon) {
      return NextResponse.json({ error: "Date not available" }, { status: 400 });
    }

    const overrides = await getAvailabilityOverrides(date, date);
    if (!isSlotOpen(date, time, rules, overrides)) {
      return NextResponse.json(
        { error: "That time is not available" },
        { status: 400 }
      );
    }

    // Swedish distance selling rules: starting a service inside the 14-day
    // withdrawal window requires the customer's explicit consent.
    if (body.withdrawalConsent !== true) {
      return NextResponse.json(
        { error: "WITHDRAWAL_CONSENT_REQUIRED" },
        { status: 400 }
      );
    }

    const product = getProduct(body.serviceId);
    // Always the catalog price: never trust a price or discount from the client.
    const catalogPriceOre = product.priceOre;

    const giftCode =
      typeof body.giftCode === "string" && body.giftCode.trim()
        ? body.giftCode.trim().slice(0, 40)
        : null;

    const dayCount = await dayBookingCount(date);
    const dayCap = dayCount ?? 0;
    if (isDateAtBookingCap(date, dayCap, rules)) {
      return NextResponse.json(
        { error: "This time slot is already booked" },
        { status: 409 }
      );
    }

    // Price order: catalog price, then the slot deal, then a gift card on what
    // is left (never below 0). The deal is decided here from the clock and the
    // bookings table; nothing the client sends can ask for it. If the day's
    // bookings could not be read there is no deal rather than a guessed one.
    const slotDiscountOre =
      dayCount === null
        ? 0
        : slotDealAmountOre({
            date,
            now: new Date(),
            hasActiveBooking: dayCount > 0,
            settings: await getSlotDealSettings(),
            priceOre: catalogPriceOre,
          });
    const priceOre = Math.max(0, catalogPriceOre - slotDiscountOre);

    // A code the visitor typed is checked before anything is stored, so a
    // refused code never leaves them with a booking at full price they
    // didn't expect. Codes on bookings share the code-check rate limit.
    if (giftCode) {
      if (!(await giftGate(request, "check"))) {
        return NextResponse.json(
          { error: "GIFT_CODE", message: GIFT_RATE_MESSAGE },
          { status: 429 }
        );
      }
      const check = await checkCodeForBooking({
        code: giftCode,
        email: contact.email,
        phone: contact.phone,
        address: contact.address,
        postalCode: contact.postalCode,
        priceOre,
      });
      if (!check.ok) {
        console.info("[bookings] gift code refused before insert", check.reason);
        return NextResponse.json(
          { error: "GIFT_CODE", message: check.message },
          { status: check.reason === "error" ? 503 : 422 }
        );
      }
    }

    const booking = await insertBooking({
      date,
      time,
      contact,
      priceOre,
      slotDiscountOre,
      serviceId: product.id,
      attribution: body.attribution ?? null,
      analyticsSessionId: body.analyticsSessionId ?? null,
      geo: visitorGeo(request.headers),
      visitorIp: clientIpFromRequest(request),
    });

    if ("error" in booking) {
      return NextResponse.json(
        { error: booking.error },
        { status: booking.status }
      );
    }

    // The booking was stored at the catalog price minus the slot deal. Reserving the card
    // lowers bookings.price_ore and sets discount_ore (the engine is the only
    // writer of both). If the card was taken in the moment between the check
    // and now, the booking still stands without the card and the visitor is told
    // on the confirmation page and in the email.
    let gift: { code: string; discountOre: number } | null = null;
    let giftRefusal: string | null = null;
    if (giftCode) {
      const reserved = await reserveCode({
        code: giftCode,
        bookingId: booking.data.id,
        email: contact.email,
        phone: contact.phone,
        address: contact.address,
        postalCode: contact.postalCode,
        priceOre,
      });
      if (reserved.ok) {
        gift = { code: reserved.summary.code, discountOre: reserved.discountOre };
      } else {
        giftRefusal = REFUSAL_LABELS_EN[reserved.reason];
        console.error("[bookings] gift code not reserved after insert", reserved.reason);
      }
    }
    const discountOre = gift?.discountOre ?? 0;
    const amountOre = Math.max(0, priceOre - discountOre);

    // No upfront payment: the booking is confirmed now and the customer pays
    // once the job is done. Emails are best-effort and never fail the booking.
    const address = `${contact.address}, ${contact.postalCode}`;
    await Promise.allSettled([
      notifyBookingConfirmed({
        date,
        time,
        name: contact.name,
        email: contact.email,
        locale: contact.locale,
        amountOre,
        address,
        serviceId: product.id,
        slotDiscountOre,
        catalogPriceOre,
        giftCard: gift
          ? { code: gift.code, discountOre, fullPriceOre: catalogPriceOre }
          : null,
        giftCodeNotApplied: Boolean(giftCode && !gift),
      }),
      notifyOwnerBooking({
        date,
        time,
        name: contact.name,
        phone: contact.phone,
        address,
        email: contact.email,
        amountOre,
        source: "web",
        serviceId: product.id,
        slotDiscountOre,
        catalogPriceOre,
        giftCard: gift
          ? { code: gift.code, discountOre, fullPriceOre: catalogPriceOre }
          : null,
        giftCodeRefused: giftCode && !gift ? (giftRefusal ?? "unknown") : null,
      }),
    ]);
    const pushBody = {
      title: `New booking: ${product.nameEn}`,
      body: `${contact.name} · ${date} ${time} · ${contact.postalCode}${
        gift ? ` · gift card −${Math.round(discountOre / 100)} kr` : ""
      }`,
      url: `/bookings/${booking.data.id}`,
      tag: `booking-${booking.data.id}`,
    };
    after(() => pushToOwner(pushBody));

    const confirmationUrl = bookingConfirmationPath(booking.data.id);
    return NextResponse.json(
      {
        booking: booking.data,
        slotDiscountOre,
        giftCard: giftCode
          ? gift
            ? { applied: true, discountOre }
            : { applied: false }
          : null,
        // The confirmation page can't tell "no code" from "code not applied"
        // (discount_ore is 0 in both), so it gets a flag that carries no data.
        confirmationUrl:
          giftCode && !gift ? `${confirmationUrl}&presentkort=ej` : confirmationUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[booking] create failed", error);
    return NextResponse.json(
      { error: "Could not save the booking. Please try again." },
      { status: 500 }
    );
  }
}

type InsertedBooking = {
  id: string;
  booking_date: string;
  booking_time: string;
};

type InsertResult = { data: InsertedBooking } | { error: string; status: number };

function sanitizeAnalyticsSessionId(
  value: string | null | undefined
): string | null {
  if (!value) return null;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  )
    ? value
    : null;
}

async function insertBooking(input: {
  date: string;
  time: string;
  contact: {
    name: string;
    email: string;
    phone: string;
    address: string;
    postalCode: string;
    locale: string;
  };
  priceOre: number;
  /** Already taken off priceOre; stored on its own column. */
  slotDiscountOre: number;
  serviceId: string;
  attribution?: Partial<AttributionInput> | null;
  analyticsSessionId?: string | null;
  geo?: VisitorGeo | null;
  visitorIp?: string | null;
}): Promise<InsertResult> {
  const supabase = getSupabaseAdminClient();
  const classified = classifyAcquisition(input.attribution);
  const geo = input.geo;

  const row = {
    booking_date: input.date,
    booking_time: toDbTime(input.time),
    status: "confirmed" as const,
    payment_status: "unpaid" as const,
    price_ore: input.priceOre,
    // Only sent when there is a deal, so a booking without one never depends
    // on the column existing.
    ...(input.slotDiscountOre > 0
      ? { slot_discount_ore: input.slotDiscountOre }
      : {}),
    service_id: input.serviceId,
    source: "web" as const,
    hold_expires_at: null,
    customer_name: input.contact.name,
    customer_email: input.contact.email,
    customer_phone: input.contact.phone,
    customer_address: `${input.contact.address}, ${input.contact.postalCode}`,
    customer_postal_code: input.contact.postalCode,
    locale: input.contact.locale,
    acquisition_channel: classified.channel,
    utm_source: classified.utmSource,
    utm_medium: classified.utmMedium,
    utm_campaign: classified.utmCampaign,
    utm_content: classified.utmContent,
    utm_term: classified.utmTerm,
    gclid: classified.gclid,
    landing_path: classified.landingPath,
    referrer_host: classified.referrerHost,
    analytics_session_id: sanitizeAnalyticsSessionId(input.analyticsSessionId),
    geo_city: geo?.city ?? null,
    geo_region: geo?.region ?? null,
    geo_country: geo?.country ?? null,
    geo_postal_code: geo?.postal_code ?? null,
    geo_latitude: geo?.latitude ?? null,
    geo_longitude: geo?.longitude ?? null,
    visitor_ip: input.visitorIp ?? null,
  };

  const attempt = async () =>
    withSupabaseTimeout(
      supabase
        .from("bookings")
        .insert(row)
        .select("id, booking_date, booking_time")
        .single()
    );

  let { data, error } = await attempt();

  if (error?.code === "23505") {
    // The conflicting row may be an abandoned checkout whose hold has lapsed.
    // Expire it and retry once before reporting the slot as taken.
    const reclaimed = await expireLapsedHold(input.date, toDbTime(input.time));
    if (!reclaimed) {
      return { error: "This time slot is already booked", status: 409 };
    }
    ({ data, error } = await attempt());
  }

  if (error) {
    if (error.code === "23505") {
      return { error: "This time slot is already booked", status: 409 };
    }
    console.error("[booking] insert failed", error.code, error.message);
    return { error: "Could not save the booking. Please try again.", status: 500 };
  }

  return { data: data as InsertedBooking };
}

/** Active bookings on a day, or null when they could not be read. */
async function dayBookingCount(dateKey: string): Promise<number | null> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await withSupabaseTimeout(
    supabase
      .from("bookings")
      .select("hold_expires_at")
      .eq("booking_date", dateKey)
      .in("status", [...SLOT_OCCUPYING_STATUSES])
  );

  if (error || !data) return null;

  const now = Date.now();
  return data.filter((row) => {
    const hold = (row as { hold_expires_at: string | null }).hold_expires_at;
    return !(hold && new Date(hold).getTime() <= now);
  }).length;
}

async function expireLapsedHold(
  dateKey: string,
  dbTime: string
): Promise<boolean> {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await withSupabaseTimeout(
      supabase
        .from("bookings")
        .update({ status: "expired" })
        .eq("booking_date", dateKey)
        .eq("booking_time", dbTime)
        .eq("status", "pending")
        .eq("payment_status", "awaiting_payment")
        .lt("hold_expires_at", new Date().toISOString())
        .select("id")
    );

    if (error) return false;
    const expired = (data ?? []) as Array<{ id: string }>;
    // These rows skip the admin's status hook, so give back any gift card
    // reserved on them here (it also puts their price back to full).
    if (expired.length > 0) {
      after(() => releaseGiftCards(expired.map((row) => row.id)));
    }
    return expired.length > 0;
  } catch {
    return false;
  }
}

/** Opportunistic replacement for the 5-minute cron on Vercel Hobby. */
async function sweepExpiredHolds(): Promise<void> {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("bookings")
      .update({ status: "expired", hold_expires_at: null })
      .eq("status", "pending")
      .eq("payment_status", "awaiting_payment")
      .lt("hold_expires_at", new Date().toISOString())
      .select("id");
    if (error) throw new Error(error.message);
    await releaseGiftCards(((data ?? []) as Array<{ id: string }>).map((row) => row.id));
  } catch (error) {
    console.error("[bookings] hold sweep failed", error);
  }
}

/** Expired holds release their gift card reservations. Never throws. */
async function releaseGiftCards(bookingIds: string[]): Promise<void> {
  await Promise.allSettled(bookingIds.map((id) => releaseReservationForBooking(id)));
}

function normalizeDateKey(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return value;
}
