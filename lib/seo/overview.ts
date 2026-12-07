import { DAILY_SEO_TYPES, type SeoAuditLogRecord, type SeoAuditType } from "./types";

export type ToolStatus = "ok" | "issues" | "failed" | "skipped" | "never";

export type GaugeTone = "idle" | "good" | "mid" | "bad";

export type GaugeModel = {
  label: string;
  value: number | null;
  display: string;
  caption: string;
  tone: GaugeTone;
};

export type ToolHeadline = {
  value: string;
  hint: string;
};

type Logs = Partial<Record<SeoAuditType, SeoAuditLogRecord>>;

/** The daily cron runs at 06:00; anything older than this missed at least one run. */
const STALE_MS = 36 * 60 * 60 * 1000;

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function isSkipped(summary?: Record<string, unknown>): boolean {
  return summary?.skipped === true;
}

/**
 * Why a run produced no usable result: a thrown error, or a crawl check that
 * could not read sitemap.xml (those store `issues` but no count).
 */
export function failureReason(log?: SeoAuditLogRecord): string | null {
  if (!log) return null;
  const summary = log.summary;
  if (typeof summary.error === "string" && summary.error) return summary.error;
  if (log.type === "sitemap-check" || log.type === "pagespeed") return null;
  const countField = log.type === "broken-links" ? "brokenCount" : "issueCount";
  if (num(summary[countField]) == null) {
    const first = list(summary.issues)[0];
    return typeof first === "string" ? first : "No result stored";
  }
  return null;
}

/** Number of findings for a finished run, or null when it never ran, was skipped or failed. */
export function issueCount(log?: SeoAuditLogRecord): number | null {
  if (!log || isSkipped(log.summary) || failureReason(log)) return null;
  const summary = log.summary;
  switch (log.type) {
    case "sitemap-check":
      return list(summary.issues).length;
    case "meta-audit":
    case "structured-data":
      return num(summary.issueCount) ?? 0;
    case "broken-links":
      return num(summary.brokenCount) ?? 0;
    case "pagespeed":
      return (list(summary.pages) as Array<{ error?: string }>).filter((page) =>
        Boolean(page.error)
      ).length;
  }
}

export function toolStatus(log?: SeoAuditLogRecord): ToolStatus {
  if (!log) return "never";
  if (isSkipped(log.summary)) return "skipped";
  if (failureReason(log)) return "failed";
  return (issueCount(log) ?? 0) > 0 ? "issues" : "ok";
}

export function isStale(log?: SeoAuditLogRecord, now = Date.now()): boolean {
  if (!log) return true;
  return now - new Date(log.created_at).getTime() > STALE_MS;
}

/** Weighted penalty per daily check. A failed check costs its full weight. */
const PENALTY: Record<string, { per: number; max: number }> = {
  "sitemap-check": { per: 15, max: 30 },
  "meta-audit": { per: 2, max: 25 },
  "broken-links": { per: 8, max: 25 },
  "structured-data": { per: 4, max: 20 },
};

export function siteHealthScore(logs: Logs): { score: number | null; caption: string } {
  const ran = DAILY_SEO_TYPES.filter((type) => logs[type] && !isSkipped(logs[type]?.summary));
  if (ran.length === 0) return { score: null, caption: "Daily checks have not run" };

  let penalty = 0;
  let failed = 0;
  let findings = 0;
  for (const type of ran) {
    const weight = PENALTY[type];
    if (!weight) continue;
    const count = issueCount(logs[type]);
    if (count == null) {
      failed += 1;
      penalty += weight.max;
    } else {
      findings += count;
      penalty += Math.min(weight.max, count * weight.per);
    }
  }

  const bits = [
    `${findings} issue${findings === 1 ? "" : "s"}`,
    failed > 0 ? `${failed} failed` : null,
    ran.length < DAILY_SEO_TYPES.length
      ? `${DAILY_SEO_TYPES.length - ran.length} never run`
      : null,
  ].filter(Boolean);

  return {
    score: Math.max(0, Math.round(100 - penalty)),
    caption: bits.join(" · "),
  };
}

export function pageSpeedAverage(log?: SeoAuditLogRecord): {
  score: number | null;
  caption: string;
} {
  if (!log) return { score: null, caption: "PageSpeed has not run" };
  if (isSkipped(log.summary)) return { score: null, caption: "PAGESPEED_API_KEY missing" };
  const scores = (list(log.summary.pages) as Array<{ performance?: number | null }>)
    .map((page) => num(page.performance))
    .filter((value): value is number => value != null);
  if (scores.length === 0) return { score: null, caption: "No Lighthouse scores stored" };
  const avg = Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length);
  return { score: avg, caption: `Mobile avg of ${scores.length} pages` };
}

export function gaugeTone(score: number | null): GaugeTone {
  if (score == null) return "idle";
  if (score >= 80) return "good";
  if (score >= 50) return "mid";
  return "bad";
}

export function buildGauges(logs: Logs): GaugeModel[] {
  const pack = [
    { label: "Site health", ...siteHealthScore(logs) },
    { label: "PageSpeed", ...pageSpeedAverage(logs.pagespeed) },
  ];
  return pack.map((item) => ({
    label: item.label,
    value: item.score,
    display: item.score == null ? "—" : String(item.score),
    caption: item.caption,
    tone: gaugeTone(item.score),
  }));
}

export function toolHeadline(type: SeoAuditType, log?: SeoAuditLogRecord): ToolHeadline {
  if (!log) return { value: "—", hint: "Never run" };
  if (isSkipped(log.summary)) {
    return {
      value: "Skipped",
      hint: typeof log.summary.reason === "string" ? log.summary.reason : "Not configured",
    };
  }
  const failure = failureReason(log);
  if (failure) return { value: "Failed", hint: failure };

  const summary = log.summary;
  switch (type) {
    case "sitemap-check":
      return { value: formatCount(num(summary.urlCount)), hint: "URLs in sitemap" };
    case "meta-audit":
      return { value: formatCount(num(summary.issueCount)), hint: "Meta issues" };
    case "broken-links":
      return {
        value: formatCount(num(summary.brokenCount)),
        hint: `Broken of ${formatCount(num(summary.checked))} checked`,
      };
    case "structured-data":
      return { value: formatCount(num(summary.issueCount)), hint: "JSON-LD issues" };
    case "pagespeed": {
      const avg = pageSpeedAverage(log);
      return {
        value: avg.score == null ? "—" : String(avg.score),
        hint: "Avg mobile Lighthouse",
      };
    }
  }
}

export function formatCount(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 }).format(
    Math.round(value)
  );
}
