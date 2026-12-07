-- Chat photos: a visitor can send Teo a photo of the headlights.
-- The photo lives in a PRIVATE Storage bucket, one folder per chat
-- ("<chat id>/<uuid>.jpg"); the chat_messages row keeps the path in meta.photo.
-- Only the service role touches it: storage.objects has RLS on (Supabase default)
-- and this migration adds no policies, so anon/authenticated can neither read
-- nor list nor write. The site deletes a chat's folder when the chat is
-- deleted or pruned (lib/chat/photoStore.ts).
-- Idempotent. No existing row is changed.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-photos',
  'chat-photos',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
