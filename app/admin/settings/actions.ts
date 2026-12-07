"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/app/admin/actions";
import { logAdminAction, requireAdmin } from "@/lib/admin/auth";
import { refreshPlaceReviews } from "@/lib/places/reviews";
import { saveChatSettings } from "@/lib/chat/settings";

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
