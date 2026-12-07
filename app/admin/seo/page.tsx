import type { ReactNode } from "react";
import {
  FileSearchIcon,
  GaugeIcon,
  ListTreeIcon,
  TagsIcon,
  UnplugIcon,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { isPageSpeedConfigured } from "@/lib/seo/pagespeed";
import {
  buildGauges,
  failureReason,
  isStale,
  toolStatus,
} from "@/lib/seo/overview";
import { latestAuditLogs } from "@/lib/seo/store";
import {
  DAILY_SEO_TYPES,
  SEO_AUDIT_TYPES,
  type SeoAuditLogRecord,
} from "@/lib/seo/types";
import { AdminShell } from "@/components/admin/AdminShell";
import { CsvDownloadButton } from "@/components/admin/CsvDownloadButton";
import { SeoCheckSection } from "@/components/admin/seo/SeoCheckSection";
import { SeoGauge } from "@/components/admin/seo/SeoGauge";
import { SeoRunForm } from "@/components/admin/seo/SeoRunForm";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { formatTimestamp } from "@/lib/time";
import {
  runAllSeoToolsAction,
  runBrokenLinksAction,
  runMetaAuditAction,
  runPageSpeedAction,
  runSitemapCheckAction,
  runStructuredDataAction,
} from "@/app/admin/seo/actions";

export const dynamic = "force-dynamic";
/** Every Run now button posts to this page, so its limit covers PageSpeed too. */
export const maxDuration = 60;

type MetaRow = {
  url: string;
  titleLength: number;
  descriptionLength: number;
  issues: string[];
};
type BrokenRow = { page: string; href: string; status: number };
type JsonLdRow = { url: string; blocks: number; types: string[]; issues: string[] };
type SpeedRow = {
  url: string;
  performance: number | null;
  lcp: string | null;
  cls: string | null;
  inp: string | null;
  error?: string;
};

function rows<T>(log: SeoAuditLogRecord | undefined, field: string): T[] {
  const value = log?.summary[field];
  return Array.isArray(value) ? (value as T[]) : [];
}

function shortUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}` || "/";
  } catch {
    return url;
  }
}

function withIssuesFirst<T extends { issues: string[] }>(list: T[]): T[] {
  return [...list].sort((a, b) => b.issues.length - a.issues.length);
}

export default async function SiteHealthPage() {
  await requireAdmin();
  const logs = await latestAuditLogs([...SEO_AUDIT_TYPES]);
  const gauges = buildGauges(logs);

  const sitemapLog = logs["sitemap-check"];
  const metaLog = logs["meta-audit"];
  const brokenLog = logs["broken-links"];
  const jsonLdLog = logs["structured-data"];
  const speedLog = logs.pagespeed;

  const sitemapIssues = rows<string>(sitemapLog, "issues");
  const metaPages = withIssuesFirst(rows<MetaRow>(metaLog, "pages")).slice(0, 200);
  const metaFlagged = metaPages.filter((page) => page.issues.length > 0).length;
  const broken = rows<BrokenRow>(brokenLog, "broken");
  const jsonLdPages = withIssuesFirst(rows<JsonLdRow>(jsonLdLog, "pages"));
  const jsonLdFlagged = jsonLdPages.filter((page) => page.issues.length > 0).length;
  const speedPages = rows<SpeedRow>(speedLog, "pages");

  const dailyLogs = DAILY_SEO_TYPES.map((type) => logs[type]);
  const lastDaily = dailyLogs
    .map((log) => log?.created_at)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  const staleCount = dailyLogs.filter((log) => isStale(log)).length;
  const failedCount = SEO_AUDIT_TYPES.filter(
    (type) => toolStatus(logs[type]) === "failed"
  ).length;

  const sitemapFacts: Array<{ label: string; value: string }> = [
    { label: "sitemap.xml", value: String(sitemapLog?.summary.sitemapStatus ?? "—") },
    { label: "robots.txt", value: String(sitemapLog?.summary.robotsStatus ?? "—") },
    { label: "URLs in sitemap", value: String(sitemapLog?.summary.urlCount ?? "—") },
    {
      label: "Sitemap in robots.txt",
      value:
        typeof sitemapLog?.summary.robotsSitemapUrl === "string"
          ? sitemapLog.summary.robotsSitemapUrl
          : "—",
    },
  ];

  return (
    <AdminShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Site health</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Free checks of the public site. Sitemap, meta tags, broken links and
            structured data run every day at 06:00. PageSpeed runs when you press
            its button.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CsvDownloadButton
            filename="site-health.csv"
            rows={Object.values(logs)
              .filter((log): log is SeoAuditLogRecord => Boolean(log))
              .map((log) => ({
                type: log.type,
                created_at: log.created_at,
                summary: JSON.stringify(log.summary),
              }))}
          />
          <SeoRunForm
            action={runAllSeoToolsAction}
            label="Run daily checks"
            pendingLabel="Running…"
          />
        </div>
      </div>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(2,minmax(0,12rem))_1fr]">
        {gauges.map((gauge) => (
          <SeoGauge key={gauge.label} model={gauge} />
        ))}
        <div className="rounded-2xl border border-border bg-card p-4 sm:col-span-2 lg:col-span-1">
          <h2 className="text-sm font-semibold">Summary</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li className="text-muted-foreground">
              Last daily run:{" "}
              <span className="text-foreground">
                {lastDaily ? formatTimestamp(lastDaily) : "Never"}
              </span>
            </li>
            {staleCount > 0 ? (
              <li className="text-amber-200">
                {staleCount} daily check{staleCount === 1 ? " has" : "s have"} not
                run in the last 36 h.
              </li>
            ) : (
              <li className="text-emerald-200">All daily checks ran in the last 36 h.</li>
            )}
            {failedCount > 0 ? (
              <li className="text-destructive">
                {failedCount} check{failedCount === 1 ? "" : "s"} failed on the last
                run.
              </li>
            ) : null}
            {!isPageSpeedConfigured() ? (
              <li className="text-muted-foreground">
                PageSpeed needs PAGESPEED_API_KEY.
              </li>
            ) : null}
          </ul>
        </div>
      </section>

      <div className="mt-6 space-y-3">
        <SeoCheckSection
          id="sitemap"
          type="sitemap-check"
          title="Sitemap & robots"
          description="Checks that /sitemap.xml and /robots.txt load and point at each other."
          icon={ListTreeIcon}
          daily
          log={sitemapLog}
          action={runSitemapCheckAction}
          findings={<Findings log={sitemapLog} items={sitemapIssues} okText="No issues found." />}
          detailLabel="Show responses"
        >
          {sitemapLog ? (
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {sitemapFacts.map((fact) => (
                <div key={fact.label} className="rounded-xl border border-border p-3">
                  <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                  <dd className="mt-1 break-all text-sm font-medium">{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </SeoCheckSection>

        <SeoCheckSection
          id="meta-audit"
          type="meta-audit"
          title="Meta tags"
          description="Title, description and Open Graph tags on every sitemap URL."
          icon={TagsIcon}
          daily
          log={metaLog}
          action={runMetaAuditAction}
          findings={
            <Findings
              log={metaLog}
              items={
                metaFlagged > 0
                  ? [`${metaFlagged} of ${metaPages.length} pages have issues.`]
                  : []
              }
              okText={`All ${metaPages.length} pages look fine.`}
            />
          }
          detailLabel={`Show ${metaPages.length} pages`}
        >
          {metaPages.length > 0 ? (
            <DataTable head={["URL", "Title", "Desc", "Issues"]}>
              {metaPages.map((page) => (
                <TableRow key={page.url}>
                  <UrlCell url={page.url} />
                  <TableCell>{page.titleLength}</TableCell>
                  <TableCell>{page.descriptionLength}</TableCell>
                  <IssuesCell issues={page.issues} />
                </TableRow>
              ))}
            </DataTable>
          ) : null}
        </SeoCheckSection>

        <SeoCheckSection
          id="broken-links"
          type="broken-links"
          title="Broken links"
          description="Internal links on sitemap pages that return 4xx or 5xx."
          icon={UnplugIcon}
          daily
          log={brokenLog}
          action={runBrokenLinksAction}
          findings={
            <Findings
              log={brokenLog}
              items={broken.slice(0, 3).map((row) => `${row.status || "fail"} ${shortUrl(row.href)}`)}
              okText="No broken links."
            />
          }
          detailLabel={broken.length > 0 ? `Show ${broken.length} broken links` : undefined}
        >
          {broken.length > 0 ? (
            <DataTable head={["Status", "Link", "Found on"]}>
              {broken.map((row) => (
                <TableRow key={`${row.page}|${row.href}`}>
                  <TableCell>{row.status || "fail"}</TableCell>
                  <UrlCell url={row.href} />
                  <UrlCell url={row.page} muted />
                </TableRow>
              ))}
            </DataTable>
          ) : null}
        </SeoCheckSection>

        <SeoCheckSection
          id="structured-data"
          type="structured-data"
          title="Structured data"
          description="JSON-LD on each sitemap URL. Flags missing or invalid blocks."
          icon={FileSearchIcon}
          daily
          log={jsonLdLog}
          action={runStructuredDataAction}
          findings={
            <Findings
              log={jsonLdLog}
              items={
                jsonLdFlagged > 0
                  ? [`${jsonLdFlagged} of ${jsonLdPages.length} pages have issues.`]
                  : []
              }
              okText={`All ${jsonLdPages.length} pages have valid JSON-LD.`}
            />
          }
          detailLabel={`Show ${jsonLdPages.length} pages`}
        >
          {jsonLdPages.length > 0 ? (
            <DataTable head={["URL", "Blocks", "Types", "Issues"]}>
              {jsonLdPages.map((page) => (
                <TableRow key={page.url}>
                  <UrlCell url={page.url} />
                  <TableCell>{page.blocks}</TableCell>
                  <TableCell className="text-xs">{page.types.join(", ") || "—"}</TableCell>
                  <IssuesCell issues={page.issues} />
                </TableRow>
              ))}
            </DataTable>
          ) : null}
        </SeoCheckSection>

        <SeoCheckSection
          id="pagespeed"
          type="pagespeed"
          title="PageSpeed"
          description="Mobile Lighthouse scores for key pages. Manual only: each run calls Google for every page."
          icon={GaugeIcon}
          daily={false}
          log={speedLog}
          action={runPageSpeedAction}
          findings={
            !isPageSpeedConfigured() ? (
              <p className="text-muted-foreground">
                Set PAGESPEED_API_KEY to use this check.
              </p>
            ) : (
              <Findings
                log={speedLog}
                items={speedPages
                  .filter((page) => page.error)
                  .map((page) => `${shortUrl(page.url)}: ${page.error}`)}
                okText={`${speedPages.length} pages measured.`}
              />
            )
          }
          detailLabel={speedPages.length > 0 ? "Show scores" : undefined}
        >
          {speedPages.length > 0 ? (
            <DataTable head={["URL", "Perf", "LCP", "CLS", "INP"]}>
              {speedPages.map((page) => (
                <TableRow key={page.url}>
                  <UrlCell url={page.url} />
                  <TableCell>{page.error ?? page.performance ?? "—"}</TableCell>
                  <TableCell>{page.lcp ?? "—"}</TableCell>
                  <TableCell>{page.cls ?? "—"}</TableCell>
                  <TableCell>{page.inp ?? "—"}</TableCell>
                </TableRow>
              ))}
            </DataTable>
          ) : null}
        </SeoCheckSection>
      </div>
    </AdminShell>
  );
}

function Findings({
  log,
  items,
  okText,
}: {
  log?: SeoAuditLogRecord;
  items: string[];
  okText: string;
}) {
  if (!log) return <p className="text-muted-foreground">No results yet.</p>;
  if (log.summary.skipped === true) return null;
  const failure = failureReason(log);
  if (failure) return <p className="text-destructive">Last run failed: {failure}</p>;
  if (items.length === 0) return <p className="text-emerald-200">{okText}</p>;
  return (
    <ul className="list-disc space-y-1 pl-5 text-amber-200">
      {items.map((item) => (
        <li key={item} className="break-all">
          {item}
        </li>
      ))}
    </ul>
  );
}

function DataTable({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            {head.map((label) => (
              <TableHead key={label}>{label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}

function UrlCell({ url, muted = false }: { url: string; muted?: boolean }) {
  return (
    <TableCell
      className={`max-w-xs truncate text-xs${muted ? " text-muted-foreground" : ""}`}
      title={url}
    >
      {shortUrl(url)}
    </TableCell>
  );
}

function IssuesCell({ issues }: { issues: string[] }) {
  return (
    <TableCell className="text-xs text-amber-200">{issues.join("; ") || "—"}</TableCell>
  );
}
