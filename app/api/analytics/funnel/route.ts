import { NextResponse } from "next/server";
import { isBotUserAgent } from "@/lib/analytics/bots";
import { EXCLUDED_VIEWER_IPS } from "@/lib/analytics/constants";
import {
  funnelPage,
  isFunnelChannel,
  isFunnelDevice,
  isFunnelStep,
} from "@/lib/analytics/funnelSteps";
import { clientIpFromRequest, ingestAllowed } from "@/lib/analytics/rateLimit";
import { resolveHeatmapDevice } from "@/lib/analytics/store";
import { readJsonBody } from "@/lib/analytics/validate";
import { getSupabaseAdminClient, withSupabaseTimeout } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 10;

let loggedFailure = false;
function logOnce(detail: unknown) {
  if (loggedFailure) return;
  loggedFailure = true;
  console.error("[funnel] count failed", detail);
}

/**
 * Cookieless booking-funnel counter. Adds 1 to an aggregate row (day x page x
 * device x channel x step). Stores no id, IP or free text, so it needs no
 * Analys consent. Fails quietly: a missing table never breaks the page.
 */
export async function POST(request: Request) {
  // Counts come from our own pages only (sendBeacon / fetch are same-origin).
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new NextResponse(null, { status: 403 });
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > 1_000) return new NextResponse(null, { status: 413 });

  const ip = clientIpFromRequest(request);
  // Own bucket, so counts never eat the visit beacon's allowance.
  if (!ingestAllowed(`funnel:${ip ?? "unknown"}`)) {
    return new NextResponse(null, { status: 429 });
  }
  const ua = request.headers.get("user-agent");
  if (isBotUserAgent(ua)) return new NextResponse(null, { status: 204 });
  // The owner's own visits would inflate the funnel.
  if (ip !== null && (EXCLUDED_VIEWER_IPS as readonly string[]).includes(ip)) {
    return new NextResponse(null, { status: 204 });
  }

  let value: unknown;
  let bytes = 0;
  try {
    ({ value, bytes } = await readJsonBody(request));
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (bytes > 1_000 || !value || typeof value !== "object") {
    return new NextResponse(null, { status: 400 });
  }
  const body = value as Record<string, unknown>;
  const page = funnelPage(body.page);
  if (!isFunnelStep(body.step) || !page || !isFunnelChannel(body.channel) || !isFunnelDevice(body.device)) {
    return new NextResponse(null, { status: 400 });
  }
  const device = resolveHeatmapDevice(body.device, ua);

  try {
    const { error } = await withSupabaseTimeout(
      getSupabaseAdminClient().rpc("increment_funnel_count", {
        p_page: page,
        p_device: device,
        p_channel: body.channel,
        p_step: body.step,
      })
    );
    if (error) logOnce(error.code ?? error.message);
  } catch (error) {
    logOnce(error);
  }
  return new NextResponse(null, { status: 204 });
}
