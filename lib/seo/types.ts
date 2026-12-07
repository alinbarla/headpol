/**
 * Free site checks shown on /admin/seo. Old seo_audit_logs rows from the
 * removed DataForSEO tools stay in the table; nothing reads them any more.
 */
export const SEO_AUDIT_TYPES = [
  "sitemap-check",
  "meta-audit",
  "broken-links",
  "structured-data",
  "pagespeed",
] as const;

export type SeoAuditType = (typeof SEO_AUDIT_TYPES)[number];

/** Run by the 06:00 cron and by "Run daily checks". PageSpeed stays manual: it is slow. */
export const DAILY_SEO_TYPES: SeoAuditType[] = [
  "sitemap-check",
  "meta-audit",
  "broken-links",
  "structured-data",
];

/** Slow tools: no hourly cooldown on manual runs. */
export const MANUAL_SEO_TYPES: SeoAuditType[] = ["pagespeed"];

export type SeoAuditLogRecord = {
  id: string;
  type: SeoAuditType;
  summary: Record<string, unknown>;
  created_at: string;
};

export type SeoRunResult = {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  summary: Record<string, unknown>;
};
