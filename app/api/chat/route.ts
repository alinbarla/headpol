import { NextResponse } from "next/server";
import { clientIpFromRequest } from "@/lib/analytics/rateLimit";
import { isChatId } from "@/lib/chat/core";
import { ChatError, LINES, parsePost, pollChat, postChat } from "@/lib/chat/flow";

export const runtime = "nodejs";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Same-origin only: the widget lives on stralkastarpolering.se. A browser on
 * another site always sends Origin, so anything else is refused.
 */
function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    const self = request.headers.get("host");
    if (self && host === self) return true;
    const site = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null;
    return host === site || host === `www.${site}` || host === "stralkastarpolering.se" || host === "www.stralkastarpolering.se";
  } catch {
    return false;
  }
}

function errorResponse(error: unknown) {
  if (error instanceof ChatError) {
    return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status, headers: NO_STORE });
  }
  console.error("[chat] failed", error);
  return NextResponse.json({ error: { code: "server", message: LINES.error } }, { status: 500, headers: NO_STORE });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return new NextResponse(null, { status: 403 });
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    return new NextResponse(null, { status: 415 });
  }
  try {
    const raw = await request.text();
    if (raw.length > 16_000) throw new ChatError("bad", 413, "too large");
    const input = parsePost(JSON.parse(raw), clientIpFromRequest(request));
    const result = await postChat(input);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof SyntaxError) return errorResponse(new ChatError("bad", 400, "bad json"));
    return errorResponse(error);
  }
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return new NextResponse(null, { status: 403 });
  const url = new URL(request.url);
  const visitor = url.searchParams.get("visitor");
  const chat = url.searchParams.get("chat");
  const after = Number(url.searchParams.get("after") ?? 0);
  if (!isChatId(visitor) || !isChatId(chat) || !Number.isFinite(after) || after < 0) {
    return errorResponse(new ChatError("bad", 400, "bad request"));
  }
  try {
    return NextResponse.json(await pollChat(visitor, chat, after), { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
