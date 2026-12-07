import "server-only";

import { getSupabaseAdminClient, withSupabaseTimeout } from "@/lib/supabase/server";
import { isPhotoPathFor, PHOTO_BUCKET, typeFromPath, type PhotoType } from "@/lib/chat/photo";

/**
 * Private Storage bucket `chat-photos` (created by migration 202612080101).
 * Nothing here is public: the visitor never gets a link, and the admin sees a
 * photo through a same-origin route that signs a 60 second URL server-side.
 */

/** Storage calls move real files; the default 2.5 s database timeout is too short. */
const UPLOAD_MS = 20_000;
const STORAGE_MS = 10_000;

function bucket() {
  return getSupabaseAdminClient().storage.from(PHOTO_BUCKET);
}

/** Before the migration is applied the bucket does not exist: nothing to remove. */
function isMissing(message: string): boolean {
  return /not found|does not exist|no such/i.test(message);
}

export async function uploadPhoto(path: string, bytes: Uint8Array, type: PhotoType): Promise<void> {
  const { error } = await withSupabaseTimeout(
    bucket().upload(path, bytes, { contentType: type, upsert: false, cacheControl: "60" }),
    UPLOAD_MS
  );
  if (error) throw new Error(`photo upload: ${error.message}`);
}

/** Best effort: used to undo an upload when the message row could not be written. */
export async function removePhotoQuietly(path: string): Promise<void> {
  try {
    await withSupabaseTimeout(bucket().remove([path]), STORAGE_MS);
  } catch (error) {
    console.error("[chat] photo cleanup", error instanceof Error ? error.message : error);
  }
}

/** Files in one chat's folder (names only). */
export async function listChatPhotoNames(chatId: string): Promise<string[]> {
  const { data, error } = await withSupabaseTimeout(bucket().list(chatId, { limit: 1000 }), STORAGE_MS);
  if (error) {
    if (isMissing(error.message)) return [];
    throw new Error(`photo list: ${error.message}`);
  }
  return (data ?? []).map((item) => item.name).filter((name) => name && name !== ".emptyFolderPlaceholder");
}

/**
 * Deletes every photo of the given chats. Throws on a real storage error so
 * the caller keeps the chat rows and can try again (a photo must never
 * outlive the chat it belongs to).
 */
export async function removeChatPhotos(chatIds: string[]): Promise<number> {
  let removed = 0;
  for (const chatId of chatIds) {
    const names = await listChatPhotoNames(chatId);
    if (names.length === 0) continue;
    const { error } = await withSupabaseTimeout(
      bucket().remove(names.map((name) => `${chatId}/${name}`)),
      STORAGE_MS
    );
    if (error && !isMissing(error.message)) throw new Error(`photo remove: ${error.message}`);
    removed += names.length;
  }
  return removed;
}

export async function signedPhotoUrl(path: string, seconds = 60): Promise<string | null> {
  const { data, error } = await withSupabaseTimeout(bucket().createSignedUrl(path, seconds), STORAGE_MS);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/** The photo behind a chat line, for the admin route: path and type, or null. */
export async function photoOfMessage(messageId: number): Promise<{ path: string; type: PhotoType; chatId: string } | null> {
  const { data, error } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("chat_messages")
      .select("chat_id, meta")
      .eq("id", messageId)
      .maybeSingle<{ chat_id: string; meta: Record<string, unknown> | null }>()
  );
  if (error) throw new Error(error.message);
  const path = data?.meta?.photo;
  if (!data || !isPhotoPathFor(path, data.chat_id)) return null;
  return { path, type: typeFromPath(path), chatId: data.chat_id };
}
