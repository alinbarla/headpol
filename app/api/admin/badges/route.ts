import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/admin/auth";
import { countNewCallbacks } from "@/lib/callbacks/store";
import { chatCounts } from "@/lib/chat/store";

export const runtime = "nodejs";

const EMPTY_CHATS = { waiting: 0, unread: 0, attention: 0, latestVisitorAt: null };

/**
 * Sidebar badges: chats waiting for Teo or with unread visitor lines, and
 * callback requests nobody has acted on (status new). Each is read on its own,
 * so one failing (e.g. a table not migrated yet) never zeroes the other.
 */
export async function GET() {
  if (!(await isAuthenticated())) return new NextResponse(null, { status: 401 });
  const [chats, callbacks] = await Promise.all([
    chatCounts().catch(() => EMPTY_CHATS),
    countNewCallbacks().catch(() => 0),
  ]);
  return NextResponse.json({ ...chats, callbacks }, { headers: { "Cache-Control": "no-store" } });
}
