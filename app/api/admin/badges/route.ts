import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/admin/auth";
import { chatCounts } from "@/lib/chat/store";

export const runtime = "nodejs";

/** Sidebar badge: chats waiting for Teo or with unread visitor lines. */
export async function GET() {
  if (!(await isAuthenticated())) return new NextResponse(null, { status: 401 });
  try {
    const counts = await chatCounts();
    return NextResponse.json(counts, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ waiting: 0, unread: 0, attention: 0, latestVisitorAt: null }, { headers: { "Cache-Control": "no-store" } });
  }
}
