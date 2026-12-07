import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { runAllSeoTools } from "@/lib/seo/runAll";

export const runtime = "nodejs";
/** Free daily site checks only (sitemap, meta, broken links, structured data). pg_cron waits 60s. */
export const maxDuration = 60;

async function handle(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();

  const report = await runAllSeoTools();
  const failed = Object.entries(report)
    .filter(([, result]) => Boolean(result?.summary.error))
    .map(([type]) => type);
  return Response.json({ ok: failed.length === 0, failed, report });
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
