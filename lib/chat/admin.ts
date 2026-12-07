import "server-only";

import { ASSISTANT_NAME, MAX_TEXT, TEAM_NAME, type ChatLine, type ChatStatus } from "@/lib/chat/core";
import { getChatSettings, isAiConfigured } from "@/lib/chat/settings";
import {
  addLine,
  deleteChat,
  getChat,
  getVisitor,
  listLines,
  saveVisitorContact,
  updateChat,
  type ChatRow,
  type VisitorRow,
} from "@/lib/chat/store";

/** What the visitor sees when Teo changes the chat. Swedish, like the site. */
const NOTES = {
  take: `${TEAM_NAME} har anslutit till chatten.`,
  release: `${ASSISTANT_NAME} (AI) svarar igen. Skriv "prata med ${TEAM_NAME}" om du vill ha ${TEAM_NAME} tillbaka.`,
  close: "Chatten är avslutad. Tack för att du hörde av dig!",
} as const;

export type AdminThread = {
  chat: ChatRow;
  visitor: VisitorRow | null;
  lines: ChatLine[];
  aiReady: boolean;
};

export async function adminThread(chatId: string, after = 0): Promise<AdminThread | null> {
  const chat = await getChat(chatId);
  if (!chat) return null;
  const [visitor, lines, settings] = await Promise.all([
    getVisitor(chat.visitor_id),
    listLines(chatId, { after, limit: after ? 100 : 200 }),
    getChatSettings(),
  ]);
  // Opening or polling the thread counts as reading it.
  if (chat.status === "waiting" || chat.status === "human") {
    const seen = new Date().toISOString();
    await updateChat(chatId, { admin_seen_at: seen });
    chat.admin_seen_at = seen;
  }
  return { chat, visitor, lines, aiReady: settings.aiEnabled && isAiConfigured() };
}

export type AdminAction =
  | { action: "reply"; text: string }
  | { action: "take" }
  | { action: "release" }
  | { action: "close" }
  | { action: "typing" }
  | { action: "contact"; name?: string; phone?: string; email?: string; car?: string }
  | { action: "delete" };

export function parseAdminAction(body: unknown): AdminAction | null {
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const str = (value: unknown) => (typeof value === "string" ? value : undefined);
  switch (raw.action) {
    case "reply": {
      const text = (str(raw.text) ?? "").replace(/\u0000/g, "").trim().slice(0, MAX_TEXT * 2);
      return text ? { action: "reply", text } : null;
    }
    case "take":
    case "release":
    case "close":
    case "typing":
    case "delete":
      return { action: raw.action };
    case "contact":
      return { action: "contact", name: str(raw.name), phone: str(raw.phone), email: str(raw.email), car: str(raw.car) };
    default:
      return null;
  }
}

/** Runs one owner action. Returns the new status, or null when the chat is gone. */
export async function runAdminAction(chatId: string, input: AdminAction): Promise<ChatStatus | "deleted" | null> {
  const chat = await getChat(chatId);
  if (!chat) return null;

  switch (input.action) {
    case "reply": {
      // Answering takes the chat; a closed chat reopens with Teo.
      if (chat.status !== "human") {
        await updateChat(chatId, { status: "human", updated_at: new Date().toISOString() });
      }
      await addLine(chatId, "team", input.text);
      return "human";
    }
    case "take": {
      if (chat.status === "human") return "human";
      await updateChat(chatId, { status: "human" });
      await addLine(chatId, "system", NOTES.take);
      return "human";
    }
    case "release": {
      if (chat.status === "ai") return "ai";
      await updateChat(chatId, { status: "ai", team_typing_until: null });
      await addLine(chatId, "system", NOTES.release);
      return "ai";
    }
    case "close": {
      if (chat.status === "closed") return "closed";
      await updateChat(chatId, { status: "closed", team_typing_until: null });
      await addLine(chatId, "system", NOTES.close);
      return "closed";
    }
    case "typing": {
      await updateChat(chatId, { team_typing_until: new Date(Date.now() + 6000).toISOString() });
      return chat.status;
    }
    case "contact": {
      await saveVisitorContact(chat.visitor_id, input);
      return chat.status;
    }
    case "delete": {
      await deleteChat(chatId);
      return "deleted";
    }
  }
}
