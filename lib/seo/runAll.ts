import "server-only";

import { runBrokenLinkCheck } from "./broken-links";
import { runMetaAudit } from "./meta-audit";
import { runPageSpeedCheck } from "./pagespeed";
import { runSitemapCheck } from "./sitemap";
import { insertAuditLog } from "./store";
import { runStructuredDataCheck } from "./structured-data";
import { DAILY_SEO_TYPES, type SeoAuditType, type SeoRunResult } from "./types";

const RUNNERS: Record<SeoAuditType, () => Promise<SeoRunResult>> = {
  "sitemap-check": runSitemapCheck,
  "meta-audit": runMetaAudit,
  "broken-links": runBrokenLinkCheck,
  "structured-data": runStructuredDataCheck,
  pagespeed: runPageSpeedCheck,
};

export async function runSeoTool(type: SeoAuditType): Promise<SeoRunResult> {
  return RUNNERS[type]();
}

/**
 * Sequential so one cron run does not stampede the live site. A check that
 * throws still leaves a row with `error`, so the admin page shows the failure.
 */
export async function runAllSeoTools(
  types: readonly SeoAuditType[] = DAILY_SEO_TYPES
): Promise<Partial<Record<SeoAuditType, SeoRunResult>>> {
  const report: Partial<Record<SeoAuditType, SeoRunResult>> = {};
  for (const type of types) {
    try {
      report[type] = await RUNNERS[type]();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed";
      console.error(`[seo] ${type} failed`, error);
      const summary = { error: message };
      try {
        await insertAuditLog(type, summary);
      } catch (logError) {
        console.error(`[seo] could not log ${type} failure`, logError);
      }
      report[type] = { ok: false, reason: message, summary };
    }
  }
  return report;
}
