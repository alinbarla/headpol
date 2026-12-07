import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { notifyStillWaiting } from "@/lib/chat/notify";
import { pruneOldChats, type ChatRow } from "@/lib/chat/store";
import { pruneOldCallbacks } from "@/lib/callbacks/store";
import { reconcileGiftCards, type ReconcileSummary } from "@/lib/giftcards/lifecycle";
import { getSupabaseAdminClient, withSupabaseTimeout } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Every 10 minutes: one reminder push for a chat that has waited 30 minutes
 * for Teo (repush_at marks it, so it is sent once), once a night the
 * 12-month chat and "Ring mig upp" callback retention, and once an hour the
 * gift card reconcile pass (spend / release reservations a status hook
 * missed, issue missed completion cards; bounded, see lib/giftcards/lifecycle.ts).
 */
async function handle(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();

  const supabase = getSupabaseAdminClient();
  const cutoff = new Date(Date.now() - 30 * 60_000).toISOString();
  const dayAgo = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const { data, error } = await withSupabaseTimeout(
    supabase
      .from("chats")
      .select("*")
      .eq("status", "waiting")
      .is("repush_at", null)
      .lt("handoff_at", cutoff)
      .gt("handoff_at", dayAgo)
      .limit(10)
  );
  if (error) {
    console.error("[cron chat] read", error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }

  let reminded = 0;
  for (const chat of (data ?? []) as ChatRow[]) {
    // Claim first so an overlapping run can't send the same reminder twice.
    const { data: claimed } = await withSupabaseTimeout(
      supabase
        .from("chats")
        .update({ repush_at: new Date().toISOString() })
        .eq("id", chat.id)
        .is("repush_at", null)
        .select("id")
    );
    if (!claimed?.length) continue;
    const minutes = Math.round((Date.now() - new Date(chat.handoff_at ?? chat.updated_at).getTime()) / 60_000);
    await notifyStillWaiting(chat, minutes);
    reminded += 1;
  }

  let pruned = false;
  const now = new Date();
  if (now.getUTCHours() === 2 && now.getUTCMinutes() < 10) {
    try {
      await pruneOldChats();
      pruned = true;
    } catch (pruneError) {
      console.error("[cron chat] prune", pruneError);
    }
    // Separate, so a failure here never stops the chat retention (or the other way round).
    try {
      await pruneOldCallbacks();
    } catch (pruneError) {
      console.error("[cron chat] prune callbacks", pruneError);
    }
  }

  // Hourly and isolated: it can never change the reminder result above.
  let giftCards: ReconcileSummary | null = null;
  if (now.getUTCMinutes() < 10) {
    try {
      giftCards = await reconcileGiftCards();
    } catch (reconcileError) {
      console.error("[cron chat] gift card reconcile", reconcileError instanceof Error ? reconcileError.message : reconcileError);
    }
  }

  return Response.json({ reminded, pruned, giftCards });
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
