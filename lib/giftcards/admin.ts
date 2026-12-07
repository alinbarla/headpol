import "server-only";

/** Reads for the admin Gift cards page and the booking detail panel. */

import { getSupabaseAdminClient } from "@/lib/supabase/server";
import {
  GIFT_CARD_COLUMNS,
  REDEMPTION_COLUMNS,
  type GiftCardKind,
  type GiftCardRecord,
  type GiftCardRedemptionRecord,
} from "./types";

export type GiftCardListFilter = {
  kind?: GiftCardKind | "all";
  /** "expired" = active with expires_at in the past; "requests" = website requests still pending. */
  status?: "all" | "pending" | "active" | "used" | "cancelled" | "expired" | "requests";
  query?: string;
  limit?: number;
};

export type RedemptionWithBooking = GiftCardRedemptionRecord & {
  booking: {
    id: string;
    booking_date: string;
    booking_time: string;
    customer_name: string | null;
    status: string;
  } | null;
};

export type GiftCardListItem = GiftCardRecord & {
  redemptions: RedemptionWithBooking[];
  rewards: Array<Pick<GiftCardRecord, "id" | "code" | "status" | "value_ore" | "email_sent_at">>;
  parent: Pick<GiftCardRecord, "id" | "code" | "kind"> | null;
};

export async function listGiftCards(filter: GiftCardListFilter): Promise<GiftCardListItem[]> {
  const supabase = getSupabaseAdminClient();
  let request = supabase
    .from("gift_cards")
    .select(GIFT_CARD_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(Math.min(filter.limit ?? 100, 300));

  if (filter.kind && filter.kind !== "all") request = request.eq("kind", filter.kind);

  const nowIso = new Date().toISOString();
  switch (filter.status) {
    case "pending":
    case "used":
    case "cancelled":
      request = request.eq("status", filter.status);
      break;
    case "active":
      request = request.eq("status", "active").or(`expires_at.is.null,expires_at.gte."${nowIso}"`);
      break;
    case "expired":
      request = request.eq("status", "active").lt("expires_at", nowIso);
      break;
    case "requests":
      request = request.eq("status", "pending").eq("created_by", "request");
      break;
    default:
      break;
  }

  const term = filter.query?.trim().replace(/[%,()"\\]/g, " ").trim();
  if (term) {
    request = request.or(
      [
        `code.ilike.%${term}%`,
        `owner_email.ilike.%${term}%`,
        `owner_name.ilike.%${term}%`,
        `recipient_name.ilike.%${term}%`,
      ].join(",")
    );
  }

  const { data, error } = await request;
  if (error) throw new Error(error.message);
  const cards = (data ?? []) as GiftCardRecord[];
  return attachRelations(cards);
}

async function attachRelations(cards: GiftCardRecord[]): Promise<GiftCardListItem[]> {
  if (cards.length === 0) return [];
  const supabase = getSupabaseAdminClient();
  const ids = cards.map((card) => card.id);
  const parentIds = [...new Set(cards.map((card) => card.parent_card_id).filter((id): id is string => Boolean(id)))];

  const [redemptions, rewards, parents] = await Promise.all([
    supabase
      .from("gift_card_redemptions")
      .select(`${REDEMPTION_COLUMNS}, booking:bookings(id, booking_date, booking_time, customer_name, status)`)
      .in("gift_card_id", ids)
      .order("created_at", { ascending: false }),
    supabase
      .from("gift_cards")
      .select("id, code, status, value_ore, email_sent_at, parent_card_id")
      .in("parent_card_id", ids)
      .eq("kind", "reward"),
    parentIds.length
      ? supabase.from("gift_cards").select("id, code, kind").in("id", parentIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (redemptions.error) throw new Error(redemptions.error.message);

  const byCard = new Map<string, RedemptionWithBooking[]>();
  for (const row of (redemptions.data ?? []) as unknown as RedemptionWithBooking[]) {
    const list = byCard.get(row.gift_card_id) ?? [];
    list.push(row);
    byCard.set(row.gift_card_id, list);
  }
  const rewardsByParent = new Map<string, GiftCardListItem["rewards"]>();
  for (const row of (rewards.data ?? []) as Array<GiftCardListItem["rewards"][number] & { parent_card_id: string }>) {
    const list = rewardsByParent.get(row.parent_card_id) ?? [];
    list.push({ id: row.id, code: row.code, status: row.status, value_ore: row.value_ore, email_sent_at: row.email_sent_at });
    rewardsByParent.set(row.parent_card_id, list);
  }
  const parentById = new Map(
    ((parents.data ?? []) as Array<Pick<GiftCardRecord, "id" | "code" | "kind">>).map((row) => [row.id, row])
  );

  return cards.map((card) => ({
    ...card,
    redemptions: byCard.get(card.id) ?? [],
    rewards: rewardsByParent.get(card.id) ?? [],
    parent: card.parent_card_id ? parentById.get(card.parent_card_id) ?? null : null,
  }));
}

export type GiftCardCounts = { pendingRequests: number; active: number; outstandingOre: number };

/** Header numbers: website requests waiting, active cards and the value still out there. */
export async function getGiftCardCounts(): Promise<GiftCardCounts> {
  const supabase = getSupabaseAdminClient();
  const nowIso = new Date().toISOString();
  const [requests, active] = await Promise.all([
    supabase
      .from("gift_cards")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .eq("created_by", "request"),
    supabase
      .from("gift_cards")
      .select("balance_ore")
      .eq("status", "active")
      .or(`expires_at.is.null,expires_at.gte."${nowIso}"`)
      .limit(2000),
  ]);
  const rows = (active.data ?? []) as Array<{ balance_ore: number }>;
  return {
    pendingRequests: requests.count ?? 0,
    active: rows.length,
    outstandingOre: rows.reduce((sum, row) => sum + (row.balance_ore ?? 0), 0),
  };
}

export type BookingGiftCards = {
  /** The code applied to this booking (reserved, redeemed or released). */
  applied: (GiftCardRedemptionRecord & { card: Pick<GiftCardRecord, "id" | "code" | "kind"> | null }) | null;
  /** Cards this job issues or issued: paid add-ons, its giveaway card, rewards it earned a giver. */
  issued: GiftCardRecord[];
};

export async function getBookingGiftCards(bookingId: string): Promise<BookingGiftCards> {
  const supabase = getSupabaseAdminClient();
  const [redemption, issued] = await Promise.all([
    supabase
      .from("gift_card_redemptions")
      .select(`${REDEMPTION_COLUMNS}, card:gift_cards(id, code, kind)`)
      .eq("booking_id", bookingId)
      .maybeSingle(),
    supabase
      .from("gift_cards")
      .select(GIFT_CARD_COLUMNS)
      .eq("source_booking_id", bookingId)
      .order("created_at", { ascending: true }),
  ]);
  if (redemption.error) console.error("[giftcards] booking redemption read failed", redemption.error.message);
  if (issued.error) console.error("[giftcards] booking cards read failed", issued.error.message);
  return {
    applied: (redemption.data as BookingGiftCards["applied"]) ?? null,
    issued: (issued.data ?? []) as GiftCardRecord[],
  };
}
