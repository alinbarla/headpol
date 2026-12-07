import "server-only";

import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";

const KEY = "chat_settings";

export type ChatSettings = {
  /** Show the chat on the website. */
  enabled: boolean;
  /** Let the AI answer. Off (or no API key) means every chat goes to Teo. */
  aiEnabled: boolean;
  /** Monthly AI ceiling in USD; at the cap every new question goes to Teo. */
  capUsd: number;
  /** AI answers per visitor IP per day. */
  ipDayMax: number;
};

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  enabled: true,
  aiEnabled: true,
  // About 100 kr a month, the same ceiling as the digitaltlyft chat.
  capUsd: 9,
  ipDayMax: 30,
};

export function parseChatSettings(value: unknown): ChatSettings {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const num = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_CHAT_SETTINGS.enabled,
    aiEnabled: typeof raw.aiEnabled === "boolean" ? raw.aiEnabled : DEFAULT_CHAT_SETTINGS.aiEnabled,
    capUsd: num(raw.capUsd, DEFAULT_CHAT_SETTINGS.capUsd, 0, 200),
    ipDayMax: Math.round(num(raw.ipDayMax, DEFAULT_CHAT_SETTINGS.ipDayMax, 1, 200)),
  };
}

export async function getChatSettings(): Promise<ChatSettings> {
  try {
    const { data, error } = await withSupabaseTimeout(
      getSupabaseAdminClient().from("settings").select("value").eq("key", KEY).maybeSingle()
    );
    if (error || !data) return DEFAULT_CHAT_SETTINGS;
    return parseChatSettings(data.value);
  } catch {
    return DEFAULT_CHAT_SETTINGS;
  }
}

export async function saveChatSettings(settings: ChatSettings): Promise<void> {
  const { error } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("settings")
      .upsert({ key: KEY, value: settings }, { onConflict: "key" })
  );
  if (error) throw new Error(error.message);
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}
