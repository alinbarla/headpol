"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/app/admin/actions";
import { logAdminAction, requireAdmin } from "@/lib/admin/auth";
import { refreshPlaceReviews } from "@/lib/places/reviews";
import { saveChatSettings } from "@/lib/chat/settings";
import { parseGiftCardSettings, saveGiftCardSettings } from "@/lib/giftcards/settings";

function fail(message: string): ActionState {
  return { ok: false, message };
}

/**
 * Manual Google Places refresh — same path as `/api/cron/reviews` and the
 * Supabase pg_cron schedule.
 */
export async function refreshGoogleReviewsAction(
  _prev: ActionState,
  _formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const result = await refreshPlaceReviews();

  await logAdminAction("reviews.refresh", {
    entityType: "google_reviews",
    details: {
      ok: result.ok,
      source: result.source,
      reviewCount: result.reviewCount,
      rating: result.rating,
      userRatingCount: result.userRatingCount,
      fetchedAt: result.fetchedAt,
      error: result.error ?? null,
    },
  });

  revalidatePath("/admin/settings");

  if (!result.ok) {
    return fail(result.error ?? "Could not fetch Google reviews");
  }

  const rating =
    result.rating != null
      ? result.rating.toLocaleString("sv-SE", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : "—";
  const count = result.userRatingCount ?? 0;

  return {
    ok: true,
    message: `Fetched ${result.reviewCount} reviews · ${rating} (${count})`,
  };
}


/** Website chat: on/off, AI on/off, monthly AI ceiling and per-IP daily answers. */
export async function updateChatSettingsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({
      enabled: z.enum(["true", "false"]),
      aiEnabled: z.enum(["true", "false"]),
      capUsd: z.coerce.number().min(0).max(200),
      ipDayMax: z.coerce.number().int().min(1).max(200),
    })
    .safeParse({
      enabled: formData.get("enabled"),
      aiEnabled: formData.get("aiEnabled"),
      capUsd: formData.get("capUsd"),
      ipDayMax: formData.get("ipDayMax"),
    });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid settings");

  const settings = {
    enabled: parsed.data.enabled === "true",
    aiEnabled: parsed.data.aiEnabled === "true",
    capUsd: parsed.data.capUsd,
    ipDayMax: parsed.data.ipDayMax,
  };
  try {
    await saveChatSettings(settings);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save");
  }
  await logAdminAction("chat.settings", { entityType: "settings", details: settings });
  // The widget is mounted by the (cached) public layout.
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  return { ok: true, message: settings.enabled ? "Chat settings saved" : "Chat switched off on the website" };
}

/** Gift cards: giveaway / reward values and validity (kr and days in the form, öre stored). */
export async function updateGiftCardSettingsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();
  const kr = (min: number, max: number) =>
    z.coerce
      .number({ message: "Enter an amount in kr" })
      .min(min, `At least ${min} kr`)
      .max(max, `At most ${max} kr`)
      .transform((value) => Math.round(value * 100));
  const days = (min: number, max: number) =>
    z.coerce
      .number({ message: "Enter a number of days" })
      .int("Whole days only")
      .min(min, `At least ${min} days`)
      .max(max, `At most ${max} days`);
  const parsed = z
    .object({
      giveawayEnabled: z.enum(["true", "false"]),
      giveawayValueKr: kr(10, 5000),
      giveawayValidDays: days(30, 1095),
      rewardEnabled: z.enum(["true", "false"]),
      rewardValueKr: kr(10, 5000),
      rewardValidDays: days(30, 1095),
      rewardMaxPerGiverPerYear: z.coerce.number().int("Whole numbers only").min(0).max(50),
      paidValidDays: days(365, 1825),
    })
    .safeParse({
      giveawayEnabled: formData.get("giveawayEnabled"),
      giveawayValueKr: formData.get("giveawayValueKr"),
      giveawayValidDays: formData.get("giveawayValidDays"),
      rewardEnabled: formData.get("rewardEnabled"),
      rewardValueKr: formData.get("rewardValueKr"),
      rewardValidDays: formData.get("rewardValidDays"),
      rewardMaxPerGiverPerYear: formData.get("rewardMaxPerGiverPerYear"),
      paidValidDays: formData.get("paidValidDays"),
    });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid settings");

  const settings = parseGiftCardSettings({
    giveawayEnabled: parsed.data.giveawayEnabled === "true",
    giveawayValueOre: parsed.data.giveawayValueKr,
    giveawayValidDays: parsed.data.giveawayValidDays,
    rewardEnabled: parsed.data.rewardEnabled === "true",
    rewardValueOre: parsed.data.rewardValueKr,
    rewardValidDays: parsed.data.rewardValidDays,
    rewardMaxPerGiverPerYear: parsed.data.rewardMaxPerGiverPerYear,
    paidValidDays: parsed.data.paidValidDays,
  });
  try {
    await saveGiftCardSettings(settings);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save");
  }
  await logAdminAction("settings.gift_cards", { entityType: "settings", entityId: "gift_card_settings", details: settings });
  revalidatePath("/admin/settings");
  revalidatePath("/admin/gift-cards");
  return { ok: true, message: "Gift card settings saved" };
}
