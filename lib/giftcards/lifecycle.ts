import "server-only";

/**
 * Gift card side of a booking status change (called from lib/bookingLifecycle.ts
 * with after(), once the new status is saved), plus the reconcile pass the
 * chat cron runs once an hour. Everything here is idempotent and never
 * throws: a failure must not undo the status change, and a step that failed
 * is simply done again by the next Completed save or the reconcile pass.
 * Each step is isolated so one failing (say, the giver's email) doesn't skip
 * the others.
 *
 * Idempotency per step (why running completion twice is safe):
 *   - spend: spend_gift_card_redemption flips reserved → redeemed once; a
 *     second call returns spent_now = false and changes nothing.
 *   - paid add-ons: only `pending` cards are issued, and issueGiftCard's
 *     compare-and-swap (pending → active) lets one call send the email.
 *   - giveaway: one per booking (unique index); an existing card is only
 *     issued if still pending.
 *   - reward: one per used card (unique index); an existing reward is only
 *     issued if still pending.
 *   - emails: sent only by the call that activates a card; failures are kept
 *     in email_error and resent by hand ("Resend").
 *
 * No backfill: jobs dated before gift cards went live (settings key
 * gift_cards_launched_at, written by the migration) never get giveaway or
 * reward cards from a re-run or the reconcile pass.
 */

import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { stockholmDateKey, addDaysToDateKey } from "@/lib/time";
import {
  createGiftCard,
  getGiftCard,
  isValidOwnerEmail,
  issueGiftCard,
  releaseOrphanReservations,
  releaseReservationForBooking,
  shortError,
  spendBookingReservation,
} from "./engine";
import { normalizeEmail, normalizePhone, rewardDecision, rewardValueFor, samePerson, type Contact } from "./rules";
import { getGiftCardSettings, type GiftCardSettings } from "./settings";
import type { GiftCardRedemptionRecord } from "./types";

type CompletedBooking = {
  id: string;
  status: string;
  booking_date: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
};

const LAUNCH_KEY = "gift_cards_launched_at";

async function step<T>(label: string, bookingId: string, work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (error) {
    console.error(`[giftcards] ${label} failed`, bookingId, shortError(error));
    return null;
  }
}

/**
 * The Stockholm date gift cards went live (first run of the migration), or
 * null when it can't be read (then no re-run issues cards: safe side).
 */
export async function getGiftCardsLaunchDateKey(): Promise<string | null> {
  try {
    const { data, error } = await getSupabaseAdminClient()
      .from("settings")
      .select("value")
      .eq("key", LAUNCH_KEY)
      .maybeSingle();
    if (error || !data) return null;
    const value = (data as { value: unknown }).value;
    const date = typeof value === "string" ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return null;
    return stockholmDateKey(date);
  } catch {
    return null;
  }
}

export type CompletionOptions = {
  /**
   * True when the job was already Completed before (re-save, reconcile): then
   * giveaway and reward cards are only issued for jobs dated on or after the
   * launch day, so old jobs are never backfilled.
   */
  rerun?: boolean;
};

/** Job Completed: spend the reserved card, reward the giver, issue paid add-ons and the giveaway card. */
export async function handleBookingCompleted(bookingId: string, options: CompletionOptions = {}): Promise<void> {
  try {
    const { data, error } = await getSupabaseAdminClient()
      .from("bookings")
      .select("id, status, booking_date, customer_name, customer_email, customer_phone")
      .eq("id", bookingId)
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("[giftcards] completed booking lookup failed", bookingId, error.message);
      return;
    }
    const booking = data as CompletedBooking;
    // The status may have been changed back before this ran.
    if (booking.status !== "completed") return;

    let earnsCards = true;
    if (options.rerun) {
      const launch = await getGiftCardsLaunchDateKey();
      earnsCards = Boolean(launch && booking.booking_date >= launch);
    }

    const settings = await getGiftCardSettings();

    const spent = await step("spend", bookingId, () => spendBookingReservation(bookingId));
    if (spent && earnsCards) {
      await step("giver reward", bookingId, () => rewardGiver(booking, spent.redemption, settings));
    }
    // Bought with this job: always issued once the job is done.
    await step("paid add-on cards", bookingId, () => issuePaidAddOns(bookingId));
    if (earnsCards) {
      await step("giveaway card", bookingId, () => issueGiveaway(booking, settings));
    }
  } catch (error) {
    console.error("[giftcards] handleBookingCompleted failed", bookingId, shortError(error));
  }
}

/** Cancelled, no-show or expired: give the reserved card back. */
export async function releaseBookingReservation(bookingId: string): Promise<void> {
  try {
    await releaseReservationForBooking(bookingId);
  } catch (error) {
    console.error("[giftcards] releaseBookingReservation failed", bookingId, shortError(error));
  }
}

/** Paid cards the customer bought with this job: issued (and emailed) now that it is done. */
async function issuePaidAddOns(bookingId: string) {
  const { data, error } = await getSupabaseAdminClient()
    .from("gift_cards")
    .select("id")
    .eq("source_booking_id", bookingId)
    .eq("kind", "paid")
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  for (const row of (data ?? []) as Array<{ id: string }>) {
    const result = await issueGiftCard(row.id);
    if (!result.ok) console.error("[giftcards] add-on issue failed", row.id, shortError(result.error));
  }
}

/** Every customer whose job is done gets a card to give to a friend (value from the gift card settings). */
async function issueGiveaway(booking: CompletedBooking, settings: GiftCardSettings) {
  if (!settings.giveawayEnabled) return;
  // No email, nothing to send it to: skipped (Teo can create a card by hand).
  if (!isValidOwnerEmail(booking.customer_email)) return;
  const created = await createGiftCard({
    kind: "giveaway",
    createdBy: "system",
    valueOre: settings.giveawayValueOre,
    ownerName: booking.customer_name,
    ownerEmail: booking.customer_email,
    ownerPhone: booking.customer_phone,
    sourceBookingId: booking.id,
  });
  if (!created.ok) throw new Error(created.error);
  // A no-op when it is already active (second Completed): one card, one email.
  if (created.card.status === "pending") {
    const issued = await issueGiftCard(created.card.id);
    if (!issued.ok) throw new Error(issued.error);
  }
}

/**
 * The giver's thank-you card, once per used card, capped per giver per year.
 * Worth the reward setting, but never more than this job actually got off.
 */
async function rewardGiver(
  booking: CompletedBooking,
  redemption: GiftCardRedemptionRecord,
  settings: GiftCardSettings
) {
  const parent = await getGiftCard(redemption.gift_card_id);
  if (!parent) return;
  const giver: Contact = { email: parent.owner_email, phone: parent.owner_phone };
  const customer: Contact = { email: booking.customer_email, phone: booking.customer_phone };

  // A reward that already exists (earlier run) only needs issuing if it got stuck.
  const { data: existingRows } = await getSupabaseAdminClient()
    .from("gift_cards")
    .select("id, status")
    .eq("parent_card_id", parent.id)
    .eq("kind", "reward");
  const existing = (existingRows ?? [])[0] as { id: string; status: string } | undefined;
  if (existing) {
    if (existing.status === "pending") await issueGiftCard(existing.id);
    return;
  }

  const decision = rewardDecision({
    parentKind: parent.kind,
    giver,
    customer,
    rewardEnabled: settings.rewardEnabled,
    rewardsLast365Days: await countRecentRewards(giver),
    maxPerYear: settings.rewardMaxPerGiverPerYear,
  });
  if (!decision.ok) {
    if (decision.reason === "cap") console.info("[giftcards] reward cap reached", parent.id);
    return;
  }

  const valueOre = rewardValueFor(settings.rewardValueOre, redemption.amount_ore);
  if (valueOre <= 0) return;

  const created = await createGiftCard({
    kind: "reward",
    createdBy: "system",
    valueOre,
    ownerName: parent.owner_name,
    ownerEmail: parent.owner_email,
    ownerPhone: parent.owner_phone,
    parentCardId: parent.id,
    sourceBookingId: booking.id,
  });
  if (!created.ok) throw new Error(created.error);
  if (created.card.status === "pending") {
    const issued = await issueGiftCard(created.card.id);
    if (!issued.ok) throw new Error(issued.error);
  }
}

/** Reward cards (not cancelled) the giver got in the last 365 days, by email or phone. */
async function countRecentRewards(giver: Contact): Promise<number> {
  const since = new Date(Date.now() - 365 * 86_400_000).toISOString();
  const email = normalizeEmail(giver.email);
  const phone = normalizePhone(giver.phone);
  const supabase = getSupabaseAdminClient();
  const base = () =>
    supabase
      .from("gift_cards")
      .select("id, owner_email, owner_phone")
      .eq("kind", "reward")
      .neq("status", "cancelled")
      .gte("created_at", since)
      .limit(200);

  const results = await Promise.all([
    // owner_email is stored lower-cased (createGiftCard), so plain equality.
    email ? base().eq("owner_email", email) : null,
    phone ? base().ilike("owner_phone", `%${phone.split("").join("%")}%`) : null,
  ]);
  const ids = new Set<string>();
  for (const result of results) {
    if (!result) continue;
    if (result.error) throw new Error(result.error.message);
    for (const row of (result.data ?? []) as Array<{ id: string; owner_email: string | null; owner_phone: string | null }>) {
      if (samePerson(giver, { email: row.owner_email, phone: row.owner_phone })) ids.add(row.id);
    }
  }
  return ids.size;
}

// -- Reconcile ----------------------------------------------------------------

const RELEASING_STATUSES = new Set(["cancelled", "no_show", "expired"]);
/** Completed jobs looked at for missed cards: dated within this many days. */
const RECONCILE_WINDOW_DAYS = 45;
/** Missed rewards only for the most recent jobs (refused rewards would repeat forever). */
const REWARD_WINDOW_DAYS = 14;

export type ReconcileSummary = {
  orphansReleased: number;
  released: number;
  completed: number;
  skipped: number;
};

/**
 * Catches what an after() hook missed (a crash, a timeout, a failed step):
 *   1. reservations whose booking was deleted are released;
 *   2. reservations on Completed jobs are spent (with the rest of completion),
 *      reservations on cancelled / no-show / expired jobs are released;
 *   3. Completed jobs since launch that miss a card (giveaway not created,
 *      a card still pending, a used card without its reward) get completion
 *      run again.
 * At most `limit` bookings are worked on per run; logs carry counts and
 * booking ids only, never codes. Never throws.
 */
export async function reconcileGiftCards(limit = 5): Promise<ReconcileSummary> {
  const summary: ReconcileSummary = { orphansReleased: 0, released: 0, completed: 0, skipped: 0 };
  const supabase = getSupabaseAdminClient();
  let budget = limit;

  try {
    summary.orphansReleased = await releaseOrphanReservations();
  } catch (error) {
    console.error("[giftcards reconcile] orphans", shortError(error));
  }

  const done = new Set<string>();

  // 2. Open reservations on bookings that are no longer open.
  try {
    const { data, error } = await supabase
      .from("gift_card_redemptions")
      .select("booking_id, booking:bookings(status)")
      .eq("status", "reserved")
      .not("booking_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(300);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as unknown as Array<{ booking_id: string; booking: { status: string } | null }>) {
      if (budget <= 0) break;
      const status = row.booking?.status;
      if (status === "completed") {
        await handleBookingCompleted(row.booking_id, { rerun: true });
        summary.completed += 1;
        done.add(row.booking_id);
        budget -= 1;
      } else if (status && RELEASING_STATUSES.has(status)) {
        if (await releaseReservationForBooking(row.booking_id)) summary.released += 1;
        budget -= 1;
      }
    }
  } catch (error) {
    console.error("[giftcards reconcile] reservations", shortError(error));
  }

  // 3. Completed jobs since launch that miss a card.
  try {
    const launch = await getGiftCardsLaunchDateKey();
    if (launch && budget > 0) {
      const today = stockholmDateKey();
      const windowStart = addDaysToDateKey(today, -RECONCILE_WINDOW_DAYS);
      const from = launch > windowStart ? launch : windowStart;
      const rewardFrom = addDaysToDateKey(today, -REWARD_WINDOW_DAYS);
      const settings = await getGiftCardSettings();

      const { data: bookings, error } = await supabase
        .from("bookings")
        .select("id, booking_date, customer_email")
        .eq("status", "completed")
        .gte("booking_date", from)
        .order("booking_date", { ascending: false })
        // 100 ids keep the .in() lookups below well inside URL limits.
        .limit(100);
      if (error) throw new Error(error.message);
      const rows = (bookings ?? []) as Array<{ id: string; booking_date: string; customer_email: string | null }>;
      const ids = rows.map((row) => row.id);

      if (ids.length > 0) {
        const [cards, redeemed] = await Promise.all([
          supabase.from("gift_cards").select("id, kind, status, source_booking_id").in("source_booking_id", ids),
          supabase
            .from("gift_card_redemptions")
            .select("booking_id, gift_card_id, card:gift_cards(kind)")
            .eq("status", "redeemed")
            .in("booking_id", ids),
        ]);
        if (cards.error) throw new Error(cards.error.message);
        if (redeemed.error) throw new Error(redeemed.error.message);

        const cardRows = (cards.data ?? []) as Array<{ id: string; kind: string; status: string; source_booking_id: string }>;
        const hasGiveaway = new Set(cardRows.filter((c) => c.kind === "giveaway").map((c) => c.source_booking_id));
        const hasPending = new Set(cardRows.filter((c) => c.status === "pending").map((c) => c.source_booking_id));

        // Used cards (not reward cards) on recent jobs without their reward yet.
        const recent = new Set(rows.filter((row) => row.booking_date >= rewardFrom).map((row) => row.id));
        const usedOnRecent = ((redeemed.data ?? []) as unknown as Array<{
          booking_id: string;
          gift_card_id: string;
          card: { kind: string } | null;
        }>).filter((row) => recent.has(row.booking_id) && row.card && row.card.kind !== "reward");
        const missingReward = new Set<string>();
        if (settings.rewardEnabled && usedOnRecent.length > 0) {
          const { data: rewards, error: rewardError } = await supabase
            .from("gift_cards")
            .select("parent_card_id")
            .eq("kind", "reward")
            .in("parent_card_id", usedOnRecent.map((row) => row.gift_card_id));
          if (rewardError) throw new Error(rewardError.message);
          const rewarded = new Set(((rewards ?? []) as Array<{ parent_card_id: string }>).map((r) => r.parent_card_id));
          for (const row of usedOnRecent) {
            if (!rewarded.has(row.gift_card_id)) missingReward.add(row.booking_id);
          }
        }

        for (const row of rows) {
          if (budget <= 0) break;
          if (done.has(row.id)) continue;
          const needsGiveaway =
            settings.giveawayEnabled && isValidOwnerEmail(row.customer_email) && !hasGiveaway.has(row.id);
          if (!needsGiveaway && !hasPending.has(row.id) && !missingReward.has(row.id)) continue;
          await handleBookingCompleted(row.id, { rerun: true });
          summary.completed += 1;
          done.add(row.id);
          budget -= 1;
        }
        summary.skipped = Math.max(0, rows.length - done.size);
      }
    }
  } catch (error) {
    console.error("[giftcards reconcile] completed jobs", shortError(error));
  }

  if (summary.orphansReleased || summary.released || summary.completed) {
    console.info("[giftcards reconcile]", JSON.stringify({ ...summary, bookings: [...done] }));
  }
  return summary;
}
