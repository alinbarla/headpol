import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticated, logAdminAction } from "@/lib/admin/auth";
import { isSameOrigin } from "@/lib/admin/sameOrigin";
import { adminThread, parseAdminAction, runAdminAction } from "@/lib/chat/admin";
import { isChatId } from "@/lib/chat/core";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

/** Live thread for the admin: new lines since `after`, status, contact. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/admin/chats/[id]">) {
  if (!(await isAuthenticated())) return new NextResponse(null, { status: 401 });
  const { id } = await ctx.params;
  if (!isChatId(id)) return new NextResponse(null, { status: 400 });
  const after = Number(request.nextUrl.searchParams.get("after") ?? 0);
  try {
    const thread = await adminThread(id, Number.isFinite(after) && after > 0 ? after : 0);
    if (!thread) return NextResponse.json({ gone: true }, { status: 404, headers: NO_STORE });
    return NextResponse.json(
      { status: thread.chat.status, lines: thread.lines, visitor: thread.visitor },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("[admin chat] poll", error);
    return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/admin/chats/[id]">) {
  if (!(await isAuthenticated())) return new NextResponse(null, { status: 401 });
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const { id } = await ctx.params;
  if (!isChatId(id)) return new NextResponse(null, { status: 400 });
  const input = parseAdminAction(await request.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "bad request" }, { status: 400, headers: NO_STORE });
  try {
    const status = await runAdminAction(id, input);
    if (status === null) return NextResponse.json({ gone: true }, { status: 404, headers: NO_STORE });
    if (input.action !== "typing") {
      await logAdminAction(`chat.${input.action}`, { entityType: "chat", entityId: id });
    }
    return NextResponse.json({ status }, { headers: NO_STORE });
  } catch (error) {
    console.error("[admin chat] action", error);
    return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });
  }
}
