import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { after } from "next/server";
import {
  ASSISTANT_NAME,
  asksForPerson,
  isChatId,
  MAX_LINES_PER_CHAT,
  MAX_TEXT,
  newChatId,
  sniffContact,
  TEAM_NAME,
  type ChatLine,
  type ChatStatus,
} from "@/lib/chat/core";
import { estimateUsd, runAi } from "@/lib/chat/ai";
import { knowledge, nextOpenTimes } from "@/lib/chat/knowledge";
import { notifyHandover, notifyVisitorMessage, notifyVisitorPhoto } from "@/lib/chat/notify";
import {
  detectImageType,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS_PER_CHAT,
  PHOTO_PLACEHOLDER,
  photoPath,
} from "@/lib/chat/photo";
import { listChatPhotoNames, removePhotoQuietly, uploadPhoto } from "@/lib/chat/photoStore";
import { getChatSettings, isAiConfigured } from "@/lib/chat/settings";
import {
  addLine,
  claimHandover,
  countLines,
  createChat,
  getChat,
  getVisitor,
  listLines,
  saveVisitorContact,
  touchVisitor,
  updateChat,
  type ChatRow,
} from "@/lib/chat/store";
import { isProductId } from "@/lib/products";
import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";
import { formatDateKey, stockholmDateKey } from "@/lib/time";

/** What the visitor sees (Swedish; the site is Swedish only). */
export const LINES = {
  // Digly's handover line: no response time, the chat header says Online.
  handover: `${TEAM_NAME} tar över härifrån och svarar dig här i chatten. Lämna gärna ditt telefonnummer eller din e-post, så når han dig även om du lämnar sidan.`,
  handoverNoAi: `Tack! ${TEAM_NAME} svarar här i chatten. Skriv gärna ditt telefonnummer så kan han ringa upp dig.`,
  rate: "Du har skickat många meddelanden på kort tid. Vänta en stund och försök igen.",
  tooLong: "Chatten har blivit lång. Starta en ny chatt eller ring oss.",
  error: "Något gick fel. Försök igen om en stund.",
  handoverPhoto: `Tack för bilden! ${TEAM_NAME} tittar på den själv (${ASSISTANT_NAME} kan inte se bilder) och svarar dig här i chatten. Lämna gärna ditt telefonnummer eller din e-post, så når han dig även om du lämnar sidan.`,
  handoverPhotoNoAi: `Tack för bilden! ${TEAM_NAME} tittar på den själv och svarar dig här i chatten. Lämna gärna ditt telefonnummer eller din e-post, så når han dig även om du lämnar sidan.`,
  photoRate: "Du har skickat många bilder på kort tid. Vänta en stund och försök igen.",
  photoTooMany: `Du har skickat många bilder i den här chatten. Beskriv resten i text, så svarar ${TEAM_NAME} här.`,
  photoBad: "Bilden gick inte att använda. Välj en JPEG-, PNG- eller WebP-bild.",
  photoBig: "Bilden är för stor. Försök med en annan bild eller ta en ny.",
} as const;

export class ChatError extends Error {
  constructor(
    public code: "bad" | "rate" | "gone" | "server" | "off",
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export type PostInput = {
  visitor: string;
  chat: string | null;
  action: "message" | "new" | "human";
  text: string;
  page: string | null;
  ip: string | null;
};

export type PostResult = {
  chat: string;
  status: ChatStatus;
  lines: ChatLine[];
};

/** Salted hash of the IP (IPv6 by its /64); no new secret needed. */
export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  const key = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "chat";
  return createHash("sha256").update(`${salt}|${key}`).digest("base64url").slice(0, 32);
}

async function gate(visitor: string, ipHash: string | null, kind: string): Promise<boolean> {
  const { data, error } = await withSupabaseTimeout(
    getSupabaseAdminClient().rpc("chat_gate", { p_visitor: visitor, p_ip: ipHash ?? "none", p_kind: kind })
  );
  if (error) throw new ChatError("server", 500, error.message);
  return data === "ok";
}

function monthKey(): string {
  return stockholmDateKey().slice(0, 7);
}

async function reserve(usd: number, cap: number, ipHash: string | null, ipDayMax: number): Promise<number | null> {
  const { data, error } = await withSupabaseTimeout(
    getSupabaseAdminClient().rpc("chat_reserve", {
      p_month: monthKey(),
      p_usd: Number(usd.toFixed(5)),
      p_cap: cap,
      p_ip: ipHash ?? "none",
      p_ip_day_max: ipDayMax,
    })
  );
  if (error) throw new ChatError("server", 500, error.message);
  return typeof data === "number" ? data : null;
}

async function settle(id: number, usd: number | null): Promise<void> {
  await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("chat_spend")
      .update(usd === null ? { state: "released" } : { state: "settled", usd: Number(usd.toFixed(5)) })
      .eq("id", id)
  );
}

/** Month-to-date AI spend for the admin. */
export async function monthSpendUsd(): Promise<number> {
  const { data } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("chat_spend")
      .select("usd")
      .eq("month", monthKey())
      .in("state", ["reserved", "settled"])
  );
  return ((data ?? []) as Array<{ usd: number | string }>).reduce((sum, row) => sum + Number(row.usd), 0);
}

/**
 * Hands the chat to Teo once (conditional update), tells the visitor, and
 * notifies the owner after the response is sent.
 */
async function handover(
  chat: ChatRow,
  reason: string,
  summary: string | null,
  line: string,
  pushTitle?: string
): Promise<ChatLine | null> {
  const claimed = await claimHandover(chat.id, reason, summary);
  if (!claimed) return null;
  const system = await addLine(chat.id, "system", line, { reason });
  after(() => notifyHandover({ ...chat, status: "waiting", summary }, reason, summary, { pushTitle }).catch((error) => console.error("[chat] handover notify", error)));
  return system;
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\u0000/g, "").trim().slice(0, MAX_TEXT) : "";
}

export function parsePost(body: unknown, ip: string | null): PostInput {
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const action = raw.action === "new" || raw.action === "human" ? raw.action : "message";
  if (!isChatId(raw.visitor)) throw new ChatError("bad", 400, "bad visitor");
  const chat = raw.chat == null ? null : isChatId(raw.chat) ? raw.chat : undefined;
  if (chat === undefined) throw new ChatError("bad", 400, "bad chat");
  const text = cleanText(raw.text);
  if (action === "message" && !text) throw new ChatError("bad", 400, "empty");
  const page = typeof raw.page === "string" && raw.page.startsWith("/") ? raw.page.slice(0, 300) : null;
  return { visitor: raw.visitor, chat, action, text, page, ip };
}

export async function postChat(input: PostInput): Promise<PostResult> {
  const settings = await getChatSettings();
  if (!settings.enabled) throw new ChatError("off", 403, "chat is off");

  const ipHash = hashIp(input.ip);
  if (!(await gate(input.visitor, ipHash, input.action))) {
    throw new ChatError("rate", 429, LINES.rate);
  }
  await touchVisitor({ id: input.visitor, ipHash, locale: "sv" });

  // A chat id comes from the server ("new") or is created with the first line.
  if (input.action === "new") {
    return { chat: newChatId(), status: "ai", lines: [] };
  }

  let chat = input.chat ? await getChat(input.chat) : null;
  if (chat && chat.visitor_id !== input.visitor) throw new ChatError("bad", 404, "not found");
  if (!chat || chat.status === "closed") {
    const id = chat ? newChatId() : (input.chat ?? newChatId());
    chat = await createChat({ id, visitorId: input.visitor, page: input.page, locale: "sv" });
  } else if (input.page && input.page !== chat.page) {
    await updateChat(chat.id, { page: input.page });
    chat = { ...chat, page: input.page };
  }

  if ((await countLines(chat.id)) >= MAX_LINES_PER_CHAT) throw new ChatError("gone", 409, LINES.tooLong);

  const out: ChatLine[] = [];
  if (input.text) {
    out.push(await addLine(chat.id, "visitor", input.text));
    const contact = sniffContact(input.text);
    if (contact.email || contact.phone) await saveVisitorContact(input.visitor, contact);
  }

  // Already with Teo: just tell him there is a new line.
  if (chat.status === "waiting" || chat.status === "human") {
    if (input.text) {
      const current = chat;
      after(() => notifyVisitorMessage(current, input.text).catch((error) => console.error("[chat] notify", error)));
    }
    return { chat: chat.id, status: chat.status, lines: out };
  }

  // Asked for a person: no AI call.
  if (input.action === "human" || asksForPerson(input.text)) {
    const system = await handover(chat, "asked for a person", input.text || null, LINES.handover);
    if (system) out.push(system);
    return { chat: chat.id, status: "waiting", lines: out };
  }

  // No AI (switched off or no key): Teo answers every chat himself.
  if (!settings.aiEnabled || !isAiConfigured()) {
    const system = await handover(chat, "AI off", input.text || null, LINES.handoverNoAi);
    if (system) out.push(system);
    return { chat: chat.id, status: "waiting", lines: out };
  }

  const [knowledgeText, lines, visitor, openTimes] = await Promise.all([
    knowledge(),
    listLines(chat.id, { limit: 60 }),
    getVisitor(input.visitor),
    nextOpenTimes(),
  ]);
  const facts = {
    page: chat.page,
    known: { name: visitor?.name, phone: visitor?.phone, email: visitor?.email, car: visitor?.car },
    openTimes,
    today: formatDateKey(stockholmDateKey(), "sv"),
  };

  const reservation = await reserve(estimateUsd(knowledgeText, lines, facts), settings.capUsd, ipHash, settings.ipDayMax);
  if (reservation === null) {
    const system = await handover(chat, "AI budget reached", input.text || null, LINES.handoverNoAi);
    if (system) out.push(system);
    return { chat: chat.id, status: "waiting", lines: out };
  }

  let reply;
  try {
    reply = await runAi(knowledgeText, lines, facts);
    await settle(reservation, reply.usd);
  } catch (error) {
    console.error("[chat] AI failed", error);
    await settle(reservation, null);
    const system = await handover(chat, "AI error", input.text || null, LINES.handoverNoAi);
    if (system) out.push(system);
    return { chat: chat.id, status: "waiting", lines: out };
  }

  let book: string | null = null;
  let suggestPhoto = false;
  let handoff: { reason: string; summary: string } | null = null;
  for (const tool of reply.tools) {
    if (tool.name === "save_contact") {
      const pick = (key: string) => (typeof tool.input[key] === "string" ? (tool.input[key] as string) : undefined);
      await saveVisitorContact(input.visitor, {
        name: pick("name"),
        phone: pick("phone"),
        email: pick("email"),
        car: pick("car"),
      });
    } else if (tool.name === "suggest_booking" && isProductId(tool.input.service)) {
      book = tool.input.service;
    } else if (tool.name === "suggest_photo") {
      suggestPhoto = true;
    } else if (tool.name === "handoff_to_team") {
      handoff = {
        reason: String(tool.input.reason ?? "AI handoff").slice(0, 200),
        summary: String(tool.input.summary ?? "").slice(0, 600),
      };
    }
  }

  if (reply.text) {
    out.push(await addLine(chat.id, "ai", reply.text, {
        book,
        usd: reply.usd,
        stop: reply.stop,
        ...(suggestPhoto ? { suggest_photo: true } : {}),
      }));
    if (book) await updateChat(chat.id, { booking_suggested_at: new Date().toISOString() });
  }

  if (handoff || !reply.text) {
    const reason = handoff?.reason ?? (reply.stop === "refusal" ? "AI declined" : "AI had no answer");
    const system = await handover(chat, reason, handoff?.summary || input.text || null, reply.text ? LINES.handover : LINES.handoverNoAi);
    if (system) out.push(system);
    return { chat: chat.id, status: "waiting", lines: out };
  }

  const fresh = await getChat(chat.id);
  return { chat: chat.id, status: fresh?.status ?? "ai", lines: out };
}

export type PollResult = {
  status: ChatStatus;
  lines: ChatLine[];
  typing: boolean;
};

/** New lines from Teo, the assistant and the system since `after`. */
export async function pollChat(visitor: string, chatId: string, afterId: number): Promise<PollResult> {
  const chat = await getChat(chatId);
  if (!chat || chat.visitor_id !== visitor) throw new ChatError("bad", 404, "not found");
  const lines = (await listLines(chatId, { after: afterId, limit: 50 })).filter((line) => line.role !== "visitor");
  const typing = Boolean(chat.team_typing_until && new Date(chat.team_typing_until).getTime() > Date.now());
  return { status: chat.status, lines, typing };
}

// ── Photo to Teo ────────────────────────────────────────────────────────────

export type PhotoInput = {
  visitor: string;
  chat: string | null;
  text: string;
  page: string | null;
  ip: string | null;
  file: File;
};

/** Parses the multipart form of the upload route. Throws ChatError on bad input. */
export function parsePhotoForm(form: FormData, ip: string | null): PhotoInput {
  const visitor = form.get("visitor");
  const chatRaw = form.get("chat");
  const file = form.get("file");
  if (!isChatId(visitor)) throw new ChatError("bad", 400, "bad visitor");
  const chat = typeof chatRaw !== "string" || chatRaw === "" ? null : isChatId(chatRaw) ? chatRaw : undefined;
  if (chat === undefined) throw new ChatError("bad", 400, "bad chat");
  if (!(file instanceof File)) throw new ChatError("bad", 400, "no file");
  const pageRaw = form.get("page");
  const page = typeof pageRaw === "string" && pageRaw.startsWith("/") ? pageRaw.slice(0, 300) : null;
  return { visitor, chat, text: cleanText(form.get("text")), page, ip, file };
}

/**
 * Photo limits on top of the shared chat gate (which already counted this
 * request): 6 an hour per visitor and 15 an hour per IP, from the same ledger.
 */
async function countPhotoHits(column: "visitor_id" | "ip_hash", value: string): Promise<number> {
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count: n, error } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("chat_hits")
      .select("id", { count: "exact", head: true })
      .eq(column, value)
      .eq("kind", "photo")
      .gt("created_at", hourAgo)
  );
  if (error) throw new ChatError("server", 500, error.message);
  return n ?? 0;
}

/** A request without a readable IP shares one bucket ("none"), like the shared gate. */
async function photoGate(visitor: string, ipHash: string | null): Promise<boolean> {
  if ((await countPhotoHits("visitor_id", visitor)) > 6) return false;
  if ((await countPhotoHits("ip_hash", ipHash ?? "none")) > 15) return false;
  return true;
}

/**
 * Per-IP photo limit checked by the upload route BEFORE the body is read, so a
 * flood of big uploads is refused without parsing them. Throws ChatError.
 */
export async function photoPreGate(ip: string | null): Promise<void> {
  if ((await countPhotoHits("ip_hash", hashIp(ip) ?? "none")) > 15) {
    throw new ChatError("rate", 429, LINES.photoRate);
  }
}

/**
 * A visitor sends a photo. It is never required and the AI never sees it:
 * the line is stored with the file's path, the chat goes to Teo (the same
 * handover as "Prata med Teo") and he gets a push.
 */
export async function postPhoto(input: PhotoInput): Promise<PostResult> {
  const settings = await getChatSettings();
  if (!settings.enabled) throw new ChatError("off", 403, "chat is off");

  // Cheap checks first, before any database work.
  if (input.file.size > MAX_PHOTO_BYTES) throw new ChatError("bad", 413, LINES.photoBig);
  if (input.file.size < 12) throw new ChatError("bad", 400, LINES.photoBad);
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) throw new ChatError("bad", 415, LINES.photoBad);

  const ipHash = hashIp(input.ip);
  if (!(await gate(input.visitor, ipHash, "photo")) || !(await photoGate(input.visitor, ipHash))) {
    throw new ChatError("rate", 429, LINES.photoRate);
  }
  await touchVisitor({ id: input.visitor, ipHash, locale: "sv" });

  // Same ownership rule as the chat route: the visitor id must match the chat's.
  let chat = input.chat ? await getChat(input.chat) : null;
  if (chat && chat.visitor_id !== input.visitor) throw new ChatError("bad", 404, "not found");
  if (!chat || chat.status === "closed") {
    const id = chat ? newChatId() : (input.chat ?? newChatId());
    chat = await createChat({ id, visitorId: input.visitor, page: input.page, locale: "sv" });
  } else if (input.page && input.page !== chat.page) {
    await updateChat(chat.id, { page: input.page });
    chat = { ...chat, page: input.page };
  }

  if ((await countLines(chat.id)) >= MAX_LINES_PER_CHAT) throw new ChatError("gone", 409, LINES.tooLong);
  if ((await listChatPhotoNames(chat.id)).length >= MAX_PHOTOS_PER_CHAT) {
    throw new ChatError("rate", 429, LINES.photoTooMany);
  }

  const path = photoPath(chat.id, randomUUID(), type);
  await uploadPhoto(path, bytes, type);

  const out: ChatLine[] = [];
  try {
    out.push(await addLine(chat.id, "visitor", input.text || PHOTO_PLACEHOLDER, { photo: path, bytes: bytes.length, type }));
  } catch (error) {
    await removePhotoQuietly(path);
    throw error;
  }
  const contact = sniffContact(input.text);
  if (contact.email || contact.phone) await saveVisitorContact(input.visitor, contact);

  if (chat.status === "waiting" || chat.status === "human") {
    const current = chat;
    after(() => notifyVisitorPhoto(current, input.text || null).catch((error) => console.error("[chat] photo notify", error)));
    return { chat: chat.id, status: chat.status, lines: out };
  }

  const summary = input.text ? `Photo from a visitor: ${input.text}` : "Photo from a visitor";
  const system = await handover(
    chat,
    "sent a photo",
    summary,
    settings.aiEnabled && isAiConfigured() ? LINES.handoverPhoto : LINES.handoverPhotoNoAi,
    "Photo from a visitor"
  );
  if (system) out.push(system);
  return { chat: chat.id, status: "waiting", lines: out };
}
