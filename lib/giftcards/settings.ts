import "server-only";

import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";

const KEY = "gift_card_settings";

/**
 * Owner-editable gift card and reward rules (admin Settings → Gift cards).
 * Amounts are öre. Changing them only affects cards issued afterwards.
 */
export type GiftCardSettings = {
  /** Email a giveaway card to every customer when their job is marked Completed. */
  giveawayEnabled: boolean;
  /** What the friend gets off their first job. */
  giveawayValueOre: number;
  giveawayValidDays: number;
  /** Thank-you card to the giver when a card they gave away is used. */
  rewardEnabled: boolean;
  rewardValueOre: number;
  rewardValidDays: number;
  /** Most reward cards one giver (email) can earn in 365 days. */
  rewardMaxPerGiverPerYear: number;
  /** Validity of bought (paid) gift cards. */
  paidValidDays: number;
};

export const DEFAULT_GIFT_CARD_SETTINGS: GiftCardSettings = {
  giveawayEnabled: true,
  // Owner 2026-12-07: 150 kr off the friend's first job, no thank-you card to the giver.
  giveawayValueOre: 15000,
  giveawayValidDays: 183,
  rewardEnabled: false,
  rewardValueOre: 20000,
  rewardValidDays: 365,
  rewardMaxPerGiverPerYear: 5,
  paidValidDays: 730,
};

export function parseGiftCardSettings(value: unknown): GiftCardSettings {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const d = DEFAULT_GIFT_CARD_SETTINGS;
  const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
  const int = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.round(Math.min(max, Math.max(min, v)))
      : fallback;
  return {
    giveawayEnabled: bool(raw.giveawayEnabled, d.giveawayEnabled),
    giveawayValueOre: int(raw.giveawayValueOre, d.giveawayValueOre, 1000, 500000),
    giveawayValidDays: int(raw.giveawayValidDays, d.giveawayValidDays, 30, 1095),
    rewardEnabled: bool(raw.rewardEnabled, d.rewardEnabled),
    rewardValueOre: int(raw.rewardValueOre, d.rewardValueOre, 1000, 500000),
    rewardValidDays: int(raw.rewardValidDays, d.rewardValidDays, 30, 1095),
    rewardMaxPerGiverPerYear: int(raw.rewardMaxPerGiverPerYear, d.rewardMaxPerGiverPerYear, 0, 50),
    paidValidDays: int(raw.paidValidDays, d.paidValidDays, 365, 1825),
  };
}

export async function getGiftCardSettings(): Promise<GiftCardSettings> {
  try {
    const { data, error } = await withSupabaseTimeout(
      getSupabaseAdminClient().from("settings").select("value").eq("key", KEY).maybeSingle()
    );
    if (error || !data) return DEFAULT_GIFT_CARD_SETTINGS;
    return parseGiftCardSettings(data.value);
  } catch {
    return DEFAULT_GIFT_CARD_SETTINGS;
  }
}

export async function saveGiftCardSettings(settings: GiftCardSettings): Promise<void> {
  const { error } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("settings")
      .upsert({ key: KEY, value: settings }, { onConflict: "key" })
  );
  if (error) throw new Error(error.message);
}
