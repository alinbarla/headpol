"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/app/admin/actions";
import { logAdminAction, requireAdmin } from "@/lib/admin/auth";
import { SLOT_DEAL_LIMITS, parseSlotDealSettings } from "@/lib/slotDeals/rule";
import { saveSlotDealSettings } from "@/lib/slotDeals/settings";

function fail(message: string): ActionState {
  return { ok: false, message };
}

/** Slot deal: on/off, amount (kr in the form, öre stored) and the days-ahead window. */
export async function updateSlotDealSettingsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const minKr = SLOT_DEAL_LIMITS.amountOre.min / 100;
  const maxKr = SLOT_DEAL_LIMITS.amountOre.max / 100;
  const { min: minDays, max: maxDays } = SLOT_DEAL_LIMITS.daysAhead;
  const days = z.coerce
    .number({ message: "Enter a number of days" })
    .int("Whole days only")
    .min(minDays, `At least ${minDays} days`)
    .max(maxDays, `At most ${maxDays} days`);

  const parsed = z
    .object({
      enabled: z.enum(["true", "false"]),
      amountKr: z.coerce
        .number({ message: "Enter an amount in kr" })
        .min(minKr, `At least ${minKr} kr`)
        .max(maxKr, `At most ${maxKr} kr`)
        .transform((value) => Math.round(value * 100)),
      minDaysAhead: days,
      maxDaysAhead: days,
    })
    .refine((value) => value.maxDaysAhead >= value.minDaysAhead, {
      message: "The last day can't be before the first day",
      path: ["maxDaysAhead"],
    })
    .safeParse({
      enabled: formData.get("enabled"),
      amountKr: formData.get("amountKr"),
      minDaysAhead: formData.get("minDaysAhead"),
      maxDaysAhead: formData.get("maxDaysAhead"),
    });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid settings");
  }

  const settings = parseSlotDealSettings({
    enabled: parsed.data.enabled === "true",
    amountOre: parsed.data.amountKr,
    minDaysAhead: parsed.data.minDaysAhead,
    maxDaysAhead: parsed.data.maxDaysAhead,
  });
  try {
    await saveSlotDealSettings(settings);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save");
  }
  await logAdminAction("settings.slot_deal", {
    entityType: "settings",
    entityId: "slot_deal_settings",
    details: settings,
  });
  revalidatePath("/admin/settings");
  return {
    ok: true,
    message: settings.enabled ? "Slot deal saved" : "Slot deal switched off",
  };
}
