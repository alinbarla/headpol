import "server-only";

import webpush from "web-push";
import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";

/**
 * Web push to the owner's devices (admin installed as a home-screen app, or a
 * desktop browser). The VAPID key pair is created on first use and kept in
 * the service-role-only settings table, so no env var is needed.
 */

const VAPID_KEY = "push_vapid";
const SUBJECT = "mailto:teo@stralkastarpolering.se";
/** Only the big browser push services; anything else is refused on subscribe. */
const PUSH_HOSTS = [
  /\.push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
  /^web\.push\.apple\.com$/,
];

type VapidKeys = { publicKey: string; privateKey: string };

let cached: VapidKeys | null = null;

export async function vapidKeys(): Promise<VapidKeys> {
  if (cached) return cached;
  const supabase = getSupabaseAdminClient();
  const { data } = await withSupabaseTimeout(
    supabase.from("settings").select("value").eq("key", VAPID_KEY).maybeSingle()
  );
  const value = data?.value as Partial<VapidKeys> | undefined;
  if (value?.publicKey && value.privateKey) {
    cached = { publicKey: value.publicKey, privateKey: value.privateKey };
    return cached;
  }
  const fresh = webpush.generateVAPIDKeys();
  // ignoreDuplicates: if two requests race, the first stored pair wins.
  await withSupabaseTimeout(
    supabase
      .from("settings")
      .upsert({ key: VAPID_KEY, value: fresh }, { onConflict: "key", ignoreDuplicates: true })
  );
  const { data: again } = await withSupabaseTimeout(
    supabase.from("settings").select("value").eq("key", VAPID_KEY).maybeSingle()
  );
  const stored = (again?.value as VapidKeys | undefined) ?? fresh;
  cached = stored;
  return stored;
}

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && PUSH_HOSTS.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
}

export async function saveSubscription(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  ua: string | null;
}): Promise<void> {
  const { error } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("push_subscriptions")
      .upsert(
        { endpoint: input.endpoint, keys: input.keys, ua: input.ua?.slice(0, 300) ?? null },
        { onConflict: "endpoint" }
      )
  );
  if (error) throw new Error(error.message);
}

export async function removeSubscription(endpoint: string): Promise<void> {
  await withSupabaseTimeout(
    getSupabaseAdminClient().from("push_subscriptions").delete().eq("endpoint", endpoint)
  );
}

export async function countSubscriptions(): Promise<number> {
  const { count } = await withSupabaseTimeout(
    getSupabaseAdminClient().from("push_subscriptions").select("id", { count: "exact", head: true })
  );
  return count ?? 0;
}

export type PushMessage = {
  title: string;
  body: string;
  /** Admin path to open on tap, e.g. "/chats?id=…". */
  url: string;
  /** Same tag replaces an older notification instead of stacking. */
  tag?: string;
};

/** Sends to every stored device. Returns how many accepted it. */
export async function pushToOwner(message: PushMessage): Promise<number> {
  try {
    const { data } = await withSupabaseTimeout(
      getSupabaseAdminClient().from("push_subscriptions").select("endpoint, keys").limit(20)
    );
    const subs = (data ?? []) as Array<{ endpoint: string; keys: { p256dh: string; auth: string } }>;
    if (subs.length === 0) return 0;
    const keys = await vapidKeys();
    const payload = JSON.stringify(message);
    let ok = 0;
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(sub, payload, {
            TTL: 60 * 60 * 6,
            timeout: 8000,
            urgency: "high",
            vapidDetails: { subject: SUBJECT, publicKey: keys.publicKey, privateKey: keys.privateKey },
          });
          ok += 1;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await removeSubscription(sub.endpoint);
          else console.error("[push] send failed", status, (error as Error).message);
        }
      })
    );
    return ok;
  } catch (error) {
    console.error("[push] failed", error);
    return 0;
  }
}
