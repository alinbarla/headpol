import "server-only";

import { FUNNEL_STEPS, type FunnelStep } from "@/lib/analytics/funnelSteps";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { addDaysToDateKey, stockholmDateKey } from "@/lib/time";

export type StepCounts = { mobile: number; desktop: number; total: number };

export type BookingStepsData = {
  days: number;
  fromDay: string;
  /** True when the read failed: the zeros are not real. */
  failed: boolean;
  steps: Record<FunnelStep, StepCounts>;
};

function emptySteps(): Record<FunnelStep, StepCounts> {
  return Object.fromEntries(
    FUNNEL_STEPS.map((step) => [step, { mobile: 0, desktop: 0, total: 0 }])
  ) as Record<FunnelStep, StepCounts>;
}

/**
 * Cookieless step counts (`funnel_counts`) for the last N Stockholm days,
 * summed per step and device. Tablets count as mobile. Flags `failed` when the
 * table is missing or the read fails: the card is a hint, never a blocker.
 */
export async function getBookingSteps(days = 30): Promise<BookingStepsData> {
  const toDay = stockholmDateKey();
  const fromDay = addDaysToDateKey(toDay, -(Math.max(1, days) - 1));
  const steps = emptySteps();
  let failed = false;

  try {
    const { data, error } = await getSupabaseAdminClient()
      .from("funnel_counts")
      .select("step, device, n")
      .gte("day", fromDay)
      .limit(5000);
    if (error) throw error;

    for (const row of (data ?? []) as { step: string; device: string; n: number | string }[]) {
      const counts = steps[row.step as FunnelStep];
      if (!counts) continue;
      const n = Number(row.n) || 0;
      if (row.device === "desktop") counts.desktop += n;
      else counts.mobile += n;
      counts.total += n;
    }
  } catch (error) {
    console.error("[admin] booking steps failed", error);
    failed = true;
  }

  return { days, fromDay, failed, steps };
}
