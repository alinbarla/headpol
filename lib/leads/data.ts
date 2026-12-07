import "server-only";

import { listDroppedVisitors } from "@/lib/analytics/droppedVisitors";
import type { DroppedVisitor } from "@/lib/analytics/types";
import { getSupabaseAdminClient, withSupabaseTimeout } from "@/lib/supabase/server";

const QUERY_MS = 8000;

export type LeadRow = DroppedVisitor & { followup_sent_at: string | null };

export type LeadForFollowup = {
  id: string;
  email: string;
  name: string | null;
  dismissed_at: string | null;
  followup_sent_at: string | null;
};

/**
 * The Leads list plus each lead's follow-up stamp. The stamps are read in a
 * second, small query (only stamped rows), so the list still loads if the
 * 2026-12-08 migration that adds `followup_sent_at` hasn't run yet; then
 * `followupReady` is false and the page hides the send buttons.
 */
export async function listLeads(): Promise<{ leads: LeadRow[]; followupReady: boolean }> {
  const base = await listDroppedVisitors();

  const supabase = getSupabaseAdminClient();
  const { data, error } = await withSupabaseTimeout(
    supabase
      .from("dropped_visitors")
      .select("id, followup_sent_at")
      .is("dismissed_at", null)
      .not("followup_sent_at", "is", null),
    QUERY_MS
  );

  if (error) {
    console.error("[leads] follow-up stamps unavailable", error.message);
    return {
      leads: base.map((lead) => ({ ...lead, followup_sent_at: null })),
      followupReady: false,
    };
  }

  const stamps = new Map(
    ((data ?? []) as Array<{ id: string; followup_sent_at: string }>).map((row) => [
      row.id,
      row.followup_sent_at,
    ])
  );

  return {
    leads: base.map((lead) => ({ ...lead, followup_sent_at: stamps.get(lead.id) ?? null })),
    followupReady: true,
  };
}

export async function getLeadForFollowup(id: string): Promise<LeadForFollowup | null> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await withSupabaseTimeout(
    supabase
      .from("dropped_visitors")
      .select("id, email, name, dismissed_at, followup_sent_at")
      .eq("id", id)
      .maybeSingle(),
    QUERY_MS
  );
  if (error) throw new Error(error.message);
  return (data as LeadForFollowup | null) ?? null;
}

/**
 * Stamps `followup_sent_at` before the email goes out, but only if the row is
 * still undismissed and its stamp is still `previous` (null for a first
 * follow-up). Two taps or two tabs can't both send: the second claim matches
 * no row. Returns the new stamp, or null when the claim lost.
 */
export async function claimLeadFollowup(
  id: string,
  previous: string | null
): Promise<string | null> {
  const stamp = new Date().toISOString();
  const supabase = getSupabaseAdminClient();
  let query = supabase
    .from("dropped_visitors")
    .update({ followup_sent_at: stamp })
    .eq("id", id)
    .is("dismissed_at", null);
  query = previous ? query.eq("followup_sent_at", previous) : query.is("followup_sent_at", null);

  const { data, error } = await withSupabaseTimeout(query.select("id"), QUERY_MS);
  if (error) throw new Error(error.message);
  return (data ?? []).length === 1 ? stamp : null;
}

/** Puts the previous stamp back after a failed send (only if ours is still there). */
export async function releaseLeadFollowup(
  id: string,
  stamp: string,
  previous: string | null
): Promise<void> {
  const supabase = getSupabaseAdminClient();
  const { error } = await withSupabaseTimeout(
    supabase
      .from("dropped_visitors")
      .update({ followup_sent_at: previous })
      .eq("id", id)
      .eq("followup_sent_at", stamp),
    QUERY_MS
  );
  if (error) console.error("[leads] could not undo follow-up stamp", error.message);
}
