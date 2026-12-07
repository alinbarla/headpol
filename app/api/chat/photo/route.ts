import { NextResponse } from "next/server";
import { clientIpFromRequest } from "@/lib/analytics/rateLimit";
import { ChatError, LINES, parsePhotoForm, photoPreGate, postPhoto } from "@/lib/chat/flow";
import { MAX_PHOTO_BYTES } from "@/lib/chat/photo";

export const runtime = "nodejs";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

/** Same rule as the chat route: only the website itself may post here. */
function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    const self = request.headers.get("host");
    if (self && host === self) return true;
    const site = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null;
    return host === site || host === `www.${site}` || host === "stralkastarpolering.se" || host === "www.stralkastarpolering.se";
  } catch {
    return false;
  }
}

function errorResponse(error: unknown) {
  if (error instanceof ChatError) {
    return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status, headers: NO_STORE });
  }
  console.error("[chat photo] failed", error);
  return NextResponse.json({ error: { code: "server", message: LINES.error } }, { status: 500, headers: NO_STORE });
}

/**
 * Visitor photo upload (multipart: visitor, chat, text, page, file). The
 * browser has already resized it to a JPEG of at most 1600 px; the type and
 * size are checked again here from the bytes.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return new NextResponse(null, { status: 403 });
  if (!(request.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    return new NextResponse(null, { status: 415 });
  }
  // Refuse a missing or big body before reading it (a form adds a little on
  // top of the file). A browser always sends the length for a FormData body.
  const lengthHeader = request.headers.get("content-length");
  const length = lengthHeader === null || lengthHeader.trim() === "" ? NaN : Number(lengthHeader);
  if (!Number.isFinite(length) || length <= 0 || length > MAX_PHOTO_BYTES + 50_000) {
    return errorResponse(new ChatError("bad", 413, LINES.photoBig));
  }
  // Rate gate before any parsing.
  try {
    await photoPreGate(clientIpFromRequest(request));
  } catch (error) {
    return errorResponse(error);
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(new ChatError("bad", 400, LINES.photoBad));
  }
  try {
    const result = await postPhoto(parsePhotoForm(form, clientIpFromRequest(request)));
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
