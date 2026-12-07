import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { SeoAuditLogRecord, SeoAuditType } from "./types";

export async function insertAuditLog(
  type: SeoAuditType,
  summary: Record<string, unknown>
): Promise<void> {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("seo_audit_logs").insert({
    type,
    summary,
  });
  if (error) throw new Error(error.message);
}

export async function latestAuditLog(
  type: SeoAuditType
): Promise<SeoAuditLogRecord | null> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("seo_audit_logs")
    .select("id, type, summary, created_at")
    .eq("type", type)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as SeoAuditLogRecord | null) ?? null;
}

export async function latestAuditLogs(
  types: SeoAuditType[]
): Promise<Partial<Record<SeoAuditType, SeoAuditLogRecord>>> {
  const rows = await Promise.all(types.map((type) => latestAuditLog(type)));
  const map: Partial<Record<SeoAuditType, SeoAuditLogRecord>> = {};
  types.forEach((type, index) => {
    const row = rows[index];
    if (row) map[type] = row;
  });
  return map;
}
