"use server";

import { revalidatePath } from "next/cache";
import { logAdminAction, requireAdmin } from "@/lib/admin/auth";
import { seoToolCooldown } from "@/lib/seo/rateLimit";
import { runAllSeoTools } from "@/lib/seo/runAll";
import { DAILY_SEO_TYPES, type SeoAuditType } from "@/lib/seo/types";
import type { ActionState } from "@/app/admin/actions";

function fail(message: string): ActionState {
  return { ok: false, message };
}

async function runToolAction(type: SeoAuditType): Promise<ActionState> {
  await requireAdmin();
  const cooldown = await seoToolCooldown(type);
  if (!cooldown.allowed) {
    return fail(`Wait ${cooldown.retryAfterMinutes} min before running again.`);
  }

  try {
    // runAllSeoTools stores an error row if the check throws, so the page shows it.
    const result = (await runAllSeoTools([type]))[type];
    revalidatePath("/admin/seo");
    if (!result) return fail("Check failed.");
    await logAdminAction(`seo.${type}`, { details: result.summary });
    if (typeof result.summary.error === "string") {
      return fail(`Check failed: ${result.summary.error}`);
    }
    if (result.skipped) {
      return { ok: true, message: result.reason ?? "Skipped — not configured." };
    }
    return {
      ok: result.ok,
      message: result.ok ? "Check finished." : "Check finished with issues.",
    };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Check failed.");
  }
}

export async function runSitemapCheckAction(): Promise<ActionState> {
  return runToolAction("sitemap-check");
}

export async function runMetaAuditAction(): Promise<ActionState> {
  return runToolAction("meta-audit");
}

export async function runBrokenLinksAction(): Promise<ActionState> {
  return runToolAction("broken-links");
}

export async function runStructuredDataAction(): Promise<ActionState> {
  return runToolAction("structured-data");
}

export async function runPageSpeedAction(): Promise<ActionState> {
  return runToolAction("pagespeed");
}

/** Runs the four free daily checks (not PageSpeed) so it fits in the 60s limit. */
export async function runAllSeoToolsAction(): Promise<ActionState> {
  await requireAdmin();

  const due: SeoAuditType[] = [];
  let cooling = 0;
  let waitMin = 0;
  for (const type of DAILY_SEO_TYPES) {
    const cooldown = await seoToolCooldown(type);
    if (cooldown.allowed) {
      due.push(type);
    } else {
      cooling += 1;
      waitMin = Math.max(waitMin, cooldown.retryAfterMinutes);
    }
  }

  if (due.length === 0) {
    return fail(`Wait ${waitMin} min before running again.`);
  }

  const report = await runAllSeoTools(due);
  let failed = 0;
  for (const type of due) {
    const result = report[type];
    if (result?.summary.error) failed += 1;
    await logAdminAction(`seo.${type}`, { details: result?.summary ?? {} });
  }
  revalidatePath("/admin/seo");

  const parts = [`Ran ${due.length} check${due.length === 1 ? "" : "s"}`];
  if (cooling > 0) parts.push(`${cooling} ran less than an hour ago`);
  if (failed > 0) parts.push(`${failed} failed`);
  return { ok: failed === 0, message: `${parts.join(" · ")}.` };
}
