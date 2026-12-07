import "server-only";

import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";
import {
  DEFAULT_SLOT_DEAL_SETTINGS,
  parseSlotDealSettings,
  type SlotDealSettings,
} from "./rule";

const KEY = "slot_deal_settings";

export type { SlotDealSettings };
export { DEFAULT_SLOT_DEAL_SETTINGS, parseSlotDealSettings };

/**
 * Owner-editable slot deal (admin Settings → Slot deal). A missing row or an
 * unreachable database gives the defaults (on, 100 kr, 2 to 7 days ahead).
 */
export async function getSlotDealSettings(): Promise<SlotDealSettings> {
  try {
    const { data, error } = await withSupabaseTimeout(
      getSupabaseAdminClient()
        .from("settings")
        .select("value")
        .eq("key", KEY)
        .maybeSingle()
    );
    if (error || !data) return DEFAULT_SLOT_DEAL_SETTINGS;
    return parseSlotDealSettings(data.value);
  } catch {
    return DEFAULT_SLOT_DEAL_SETTINGS;
  }
}

export async function saveSlotDealSettings(
  settings: SlotDealSettings
): Promise<void> {
  const { error } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("settings")
      .upsert({ key: KEY, value: settings }, { onConflict: "key" })
  );
  if (error) throw new Error(error.message);
}

/**
 * The slot deal stored on bookings, by booking id (öre). Read on its own so
 * the admin booking view and the exports don't depend on the shared booking
 * column list. Fails soft: before migration 202612080103 is applied the column
 * doesn't exist, and every deal then reads as 0.
 */
export async function getSlotDiscounts(
  bookingIds: string[]
): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  const ids = [...new Set(bookingIds.filter(Boolean))];
  if (ids.length === 0) return result;

  try {
    const supabase = getSupabaseAdminClient();
    // In chunks so the request URL stays short.
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await withSupabaseTimeout(
        supabase
          .from("bookings")
          .select("id, slot_discount_ore")
          .in("id", ids.slice(i, i + 100))
      );
      if (error || !data) return result;
      for (const row of data as unknown as Array<{
        id: string;
        slot_discount_ore: number | null;
      }>) {
        const amount = Number(row.slot_discount_ore) || 0;
        if (amount > 0) result.set(row.id, amount);
      }
    }
  } catch {
    // Leave whatever was read; a missing deal shows as 0.
  }
  return result;
}
