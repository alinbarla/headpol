/**
 * Pure helpers for chat photos (visitor to Teo). No server-only imports and
 * no "@/" imports, so the widget, the upload route and `node --test` can all
 * load this file.
 */

export type PhotoType = "image/jpeg" | "image/png" | "image/webp";

/** What the browser sends: max 1600 px JPEG, normally 200 to 800 KB. */
export const MAX_PHOTO_BYTES = 2_500_000;
/** Largest file the browser will try to decode before resizing. */
export const MAX_PICK_BYTES = 30_000_000;
export const MAX_PHOTO_SIDE = 1600;
export const JPEG_QUALITY = 0.82;
export const MAX_PHOTOS_PER_CHAT = 10;
export const PHOTO_BUCKET = "chat-photos";
/** Text stored on a photo line that has no caption (the admin sees it in lists). */
export const PHOTO_PLACEHOLDER = "[Photo]";

const EXTENSIONS: Record<PhotoType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Real type of an image from its first bytes; the client's claim is never trusted. */
export function detectImageType(bytes: Uint8Array): PhotoType | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, index) => bytes[index] === byte)) return "image/png";
  const ascii = (from: number, text: string) =>
    [...text].every((char, index) => bytes[from + index] === char.charCodeAt(0));
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  return null;
}

export function photoExtension(type: PhotoType): string {
  return EXTENSIONS[type];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CHAT_RE = /^[A-Za-z0-9_-]{22,64}$/;

/** Storage path: one folder per chat, so deleting a chat deletes one folder. */
export function photoPath(chatId: string, uuid: string, type: PhotoType): string {
  if (!CHAT_RE.test(chatId)) throw new Error("bad chat id");
  if (!UUID_RE.test(uuid)) throw new Error("bad file id");
  return `${chatId}/${uuid}.${EXTENSIONS[type]}`;
}

/** True only for a path this module could have made for this chat. */
export function isPhotoPathFor(path: unknown, chatId: string): path is string {
  if (typeof path !== "string" || !CHAT_RE.test(chatId)) return false;
  const match = /^([A-Za-z0-9_-]{22,64})\/([0-9a-f-]{36})\.(jpg|png|webp)$/.exec(path);
  return Boolean(match && match[1] === chatId && UUID_RE.test(match[2]!));
}

export function typeFromPath(path: string): PhotoType {
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

/** Size after scaling so the longest side is at most `max` (never enlarges). */
export function fitWithin(width: number, height: number, max = MAX_PHOTO_SIDE): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
