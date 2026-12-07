import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticated, logAdminAction } from "@/lib/admin/auth";
import { isSameOrigin } from "@/lib/admin/sameOrigin";
import {
  countSubscriptions,
  isAllowedPushEndpoint,
  pushToOwner,
  removeSubscription,
  saveSubscription,
  vapidKeys,
} from "@/lib/push";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

/** Public VAPID key for subscribing, and how many devices get pushes. */
export async function GET() {
  if (!(await isAuthenticated())) return new NextResponse(null, { status: 401 });
  try {
    const [keys, devices] = await Promise.all([vapidKeys(), countSubscriptions()]);
    return NextResponse.json({ publicKey: keys.publicKey, devices }, { headers: NO_STORE });
  } catch (error) {
    console.error("[push] keys", error);
    return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAuthenticated())) return new NextResponse(null, { status: 401 });
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = body?.action;
  try {
    if (action === "subscribe") {
      const sub = body?.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
      const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint : "";
      const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh : "";
      const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth : "";
      if (!isAllowedPushEndpoint(endpoint) || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) {
        return NextResponse.json({ error: "This browser's push service is not supported." }, { status: 400, headers: NO_STORE });
      }
      await saveSubscription({ endpoint, keys: { p256dh, auth }, ua: request.headers.get("user-agent") });
      await logAdminAction("push.subscribe", { entityType: "push" });
      return NextResponse.json({ ok: true, devices: await countSubscriptions() }, { headers: NO_STORE });
    }
    if (action === "unsubscribe") {
      const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
      if (endpoint) await removeSubscription(endpoint);
      return NextResponse.json({ ok: true, devices: await countSubscriptions() }, { headers: NO_STORE });
    }
    if (action === "test") {
      const sent = await pushToOwner({
        title: "Notifications are on",
        body: "You'll get a push here for new chats and web bookings.",
        url: "/",
        tag: "test",
      });
      return NextResponse.json({ ok: sent > 0, sent }, { headers: NO_STORE });
    }
    return NextResponse.json({ error: "bad request" }, { status: 400, headers: NO_STORE });
  } catch (error) {
    console.error("[push] action", error);
    return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });
  }
}
