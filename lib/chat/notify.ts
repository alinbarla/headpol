import "server-only";

import { escapeHtml, sendOwnerMail } from "@/lib/bookingNotify";
import { TEAM_NAME, type ChatLine } from "@/lib/chat/core";
import { getVisitor, listLines, type ChatRow } from "@/lib/chat/store";
import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";
import { pushToOwner } from "@/lib/push";

const ADMIN_ORIGIN = (() => {
  const host = process.env.ADMIN_HOST?.trim() || "admin.stralkastarpolering.se";
  return `https://${host}`;
})();

function chatUrl(chatId: string): string {
  return `/chats?id=${encodeURIComponent(chatId)}`;
}

/** Links in visitor text are shown as text only in the owner's email. */
function stripUrls(text: string): string {
  return text.replace(/https?:\/\/\S+/gi, "[länk borttagen]");
}

function who(line: ChatLine): string {
  if (line.role === "visitor") return "Besökare";
  if (line.role === "team") return TEAM_NAME;
  if (line.role === "ai") return "AI";
  return "System";
}

/**
 * Push at most once a minute per chat (pushed_at is the last push), so a
 * visitor typing five quick lines doesn't buzz the phone five times.
 */
async function claimPushSlot(chatId: string): Promise<boolean> {
  const cutoff = new Date(Date.now() - 60_000).toISOString();
  const { data } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("chats")
      .update({ pushed_at: new Date().toISOString() })
      .eq("id", chatId)
      .or(`pushed_at.is.null,pushed_at.lt.${cutoff}`)
      .select("id")
  );
  return (data ?? []).length > 0;
}

/** A chat was handed to Teo: phone notification plus an email with the transcript. */
export async function notifyHandover(
  chat: ChatRow,
  reason: string,
  summary: string | null,
  options: { pushTitle?: string } = {}
): Promise<void> {
  const [lines, visitor] = await Promise.all([
    listLines(chat.id).catch(() => []),
    getVisitor(chat.visitor_id).catch(() => null),
  ]);
  const firstVisitor = lines.find((line) => line.role === "visitor")?.text ?? "";
  const headline = summary || firstVisitor || "New chat";

  if (await claimPushSlot(chat.id)) {
    await pushToOwner({
      title: options.pushTitle ?? (visitor?.name ? `Chat: ${visitor.name} is waiting` : "New chat to answer"),
      body: stripUrls(headline).slice(0, 160),
      url: chatUrl(chat.id),
      tag: `chat-${chat.id}`,
    });
  }

  // The push always goes out; the email stops after 8 handovers an hour so a
  // burst of chats can't flood the Gmail account that sends booking mail.
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("chats")
      .select("id", { count: "exact", head: true })
      .gt("handoff_at", hourAgo)
  );
  if ((count ?? 0) > 8) return;

  const contact = [
    visitor?.name ? `Name: ${escapeHtml(visitor.name)}` : null,
    visitor?.phone ? `Phone: <a href="tel:${escapeHtml(visitor.phone.replace(/[^\d+]/g, ""))}">${escapeHtml(visitor.phone)}</a>` : null,
    visitor?.email ? `Email: ${escapeHtml(visitor.email)}` : null,
    visitor?.car ? `Car: ${escapeHtml(visitor.car)}` : null,
    chat.page ? `Page: ${escapeHtml(chat.page)}` : null,
  ].filter(Boolean);

  const transcript = lines
    .slice(-12)
    .map((line) => `<p><strong>${who(line)}:</strong> ${escapeHtml(stripUrls(line.text))}</p>`)
    .join("");

  await sendOwnerMail({
    subject: `Chat waiting: ${stripUrls(headline).slice(0, 70)}`,
    html: `
      <p>A visitor on the website wants an answer from you (${escapeHtml(reason)}).</p>
      ${summary ? `<p><strong>${escapeHtml(summary)}</strong></p>` : ""}
      ${contact.length ? `<p>${contact.join("<br/>")}</p>` : ""}
      ${transcript}
      <p><a href="${ADMIN_ORIGIN}${chatUrl(chat.id)}">Answer in the admin</a> — your reply shows up in the visitor's chat window.</p>
    `,
  });
}

/** The visitor wrote again while the chat is with Teo. */
export async function notifyVisitorMessage(chat: ChatRow, text: string): Promise<void> {
  if (!(await claimPushSlot(chat.id))) return;
  await pushToOwner({
    title: "New chat message",
    body: stripUrls(text).slice(0, 160),
    url: chatUrl(chat.id),
    tag: `chat-${chat.id}`,
  });
}

/** A photo arrived in a chat that already is with Teo (the photo itself is never pushed or mailed). */
export async function notifyVisitorPhoto(chat: ChatRow, caption: string | null): Promise<void> {
  if (!(await claimPushSlot(chat.id))) return;
  await pushToOwner({
    title: "Photo from a visitor",
    body: caption ? stripUrls(caption).slice(0, 160) : "Open the chat to see the photo.",
    url: chatUrl(chat.id),
    tag: `chat-${chat.id}`,
  });
}

/** Follow-up push for a chat still waiting (sent once, by the chat cron). */
export async function notifyStillWaiting(chat: ChatRow, minutes: number): Promise<number> {
  return pushToOwner({
    title: `Chat waiting ${minutes} min`,
    body: chat.summary ? stripUrls(chat.summary).slice(0, 160) : "A visitor is still waiting for your answer.",
    url: chatUrl(chat.id),
    tag: `chat-${chat.id}`,
  });
}
