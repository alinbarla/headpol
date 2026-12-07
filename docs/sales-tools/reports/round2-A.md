# Round 2, agent A: "Skicka en bild" (photo to Teo)

## Files

Created
- `lib/chat/photo.ts` (pure: magic-byte check, path builder/validator, `fitWithin`, limits)
- `lib/chat/photo.test.ts` (`node --test lib/chat/photo.test.ts`, 7 tests, pass)
- `lib/chat/photoStore.ts` (server-only: upload, folder delete, signed URL, message lookup)
- `app/api/chat/photo/route.ts` (visitor upload, POST)
- `app/api/chat/photo/[id]/route.ts` (admin-only image view, GET)
- `components/chat/SendPhotoButton.tsx` (contract)
- `components/chat/resizePhoto.ts` (browser resize, strips EXIF)
- `supabase/migrations/202612080101_chat_photos.sql` (private bucket, not applied)

Changed
- `lib/chat/core.ts` (`ChatLine.photo`, `ChatLine.suggestPhoto`)
- `lib/chat/store.ts` (`toLine` flags; `deleteChat` and `pruneOldChats` delete photos first; prune now works in batches)
- `lib/chat/flow.ts` (`postPhoto`, `parsePhotoForm`, photo limits, Swedish lines, `suggest_photo` tool handling, `handover` takes a push title)
- `lib/chat/notify.ts` (`notifyHandover` push title option, `notifyVisitorPhoto`)
- `lib/chat/prompt.ts` (rule 15, tool `suggest_photo`, photo lines in AI history)
- `lib/chat/knowledge.ts` (section "Skicka en bild")
- `components/chat/ChatWidget.tsx`, `components/chat/LazyChatWidget.tsx`, `components/chat/chat.css`
- `components/admin/chat/ChatThread.tsx` (the real folder is `components/admin/chat`, not `chats`; I treated it as mine)

Not changed: `app/api/cron/chat/route.ts` already calls `pruneOldChats()`, which now removes photos, so the cron needed no edit.

## How it works

1. Visitor entry points: camera icon in the composer, "Skicka en bild" chip (empty chat), "Skicka en bild" in the ⋮ menu, a button under a Lumi answer (when Lumi calls `suggest_photo`), and `SendPhotoButton` anywhere (dispatches `spc:open` with `detail.view === "photo"`). All open the photo step in the panel. It is never required.
2. Photo step: pick or take a picture (`accept="image/*"`), preview, optional note (300 chars), "Skicka bilden". The browser decodes it (EXIF rotation applied), redraws on a canvas at most 1600 px, exports JPEG q0.82 (retries 0.65, then 1200 px, to fit 2.5 MB). Canvas export has no EXIF or GPS. The original file is never uploaded; if decoding fails (e.g. HEIC on desktop Chrome) the visitor gets a Swedish error.
3. `POST /api/chat/photo` (multipart): same-origin check, Content-Length refused above 2.55 MB, size and magic bytes (JPEG/PNG/WebP only, type from the bytes), shared `chat_gate` (kind `photo`), plus 6 photos/hour per visitor and 15/hour per IP from the `chat_hits` ledger, ownership (`chat.visitor_id` must equal the visitor id, the same mechanism as `/api/chat`), max 200 lines and 10 photos per chat. A closed or missing chat becomes a new chat.
4. File stored at `chat-photos/<chat id>/<uuid>.<ext>`; line stored as `chat_messages` row with `meta.photo = path` (text = the note, or `[Photo]`). If the row insert fails, the file is removed again.
5. Handover: status `ai` becomes `waiting` via the existing `claimHandover` (one winner), visitor sees a system line ("Tack för bilden! Teo tittar på den själv (Lumi kan inte se bilder) och svarar dig här i chatten. ..."), no response time. Push title "Photo from a visitor" plus the usual handover email (no image, no link). If the chat is already with Teo (`waiting`/`human`), a push "Photo from a visitor" goes out (max one a minute per chat). The AI is not called, so it never receives the image. If Teo later hands the chat back, the history gives the AI only "[Besökaren skickade en bild till Teo. Du kan inte se den.]".
6. Admin thread: photo lines render an `<img src="/api/chat/photo/<message id>">`. That route requires the admin session, looks up the message, creates a 60 s signed Storage URL, fetches it server-side and streams the bytes (private cache 5 min, nosniff, `sandbox` CSP). Reason: the site CSP `img-src` allows only `'self'`, so a signed Supabase URL in the browser would be blocked. The signed URL never leaves the server.
7. Deletion: `deleteChat` removes the chat folder first (if storage errors, the chat stays so it can be retried), then the rows. `pruneOldChats` (cron 02:00 UTC) removes photos of chats idle over 12 months and of chats belonging to visitors idle over 12 months, in batches (max 500 chats of each kind a night; the rest next night).
8. Lumi: rule 15 and tool `suggest_photo` (only when the visitor is unsure whether polishing helps, never required, no second ask after "no", says Lumi cannot see photos, no response-time promise). The knowledge text has a "Skicka en bild" section.
9. `LazyChatWidget` also listens for `spc:open` photo events: if the chat has not loaded yet (it waits for idle and the cookie answer), it loads at once and passes `photoRequest`, so a click on `SendPhotoButton` is never lost.

## Tested

- `node --test lib/chat/photo.test.ts`: 7 pass (JPEG/PNG/WebP magic bytes, SVG/GIF/PDF/RIFF-WAVE/short/empty refused, path builder rejects traversal, `isPhotoPathFor`, `fitWithin`).
- `npx tsc --noEmit --incremental false`: no errors in my files (remaining errors are in other agents' files: `lib/reminders/schedule.test.ts`, `lib/slotDeals/rule.test.ts`).
- `npx eslint components/chat lib/chat app/api/chat components/admin/chat/ChatThread.tsx`: clean.
- Not tested (by rule): no dev server, no build, no database, no storage, no push. The upload route, the Supabase Storage calls and the browser resize are verified by reading and types only.

## Decisions

- Admin image goes through a same-origin proxy route instead of putting the signed URL in the page (CSP, see above).
- Only the JPEG from the browser is uploaded; the server also accepts PNG/WebP (direct API calls) but cannot strip their metadata (see risks).
- Photo limits are enforced in code from `chat_hits` (kind `photo`), so no change to the `chat_gate` SQL function.
- Photo text placeholder is English `[Photo]` (it only shows in admin lists); visitors see their picture or "Bild skickad".
- Bucket limit 3 MB and MIME allow-list also set in the migration (defence in depth).
- Prune no longer deletes in one bulk statement: it batches so photos are always removed before their rows.

## Requests for the lead

1. Apply `supabase/migrations/202612080101_chat_photos.sql` before deploy: it is a hard prerequisite. Without the bucket, uploads fail with a generic error. Deleting a chat and the nightly prune treat a "bucket not found" storage error as empty, but that rests on a regex over Supabase's error text (untested); if it does not match, deleting chats fails until the migration is applied.
2. No env var needed (uses the existing Supabase service role).
3. Privacy page (`/integritetspolicy`, not my file). Suggested Swedish text, under the chat section:

   > **Bilder i chatten.** Du kan, om du vill, skicka en bild på dina strålkastare i chatten. Bilden förminskas i din webbläsare och platsdata (EXIF) tas bort innan den skickas. Bilden sparas privat och ses bara av oss. AI-assistenten Lumi ser aldrig bilden. Vi raderar bilden när chatten raderas, senast 12 månader efter sista meddelandet. Rättslig grund: berättigat intresse (att kunna svara på din fråga).

4. If the privacy page lists processors, Supabase Storage (already the host of the database) covers the files.
5. The contract's default label "Skicka en bild till Lumi" is misleading (the photo goes to Teo and Lumi cannot see it). Change the default in the roadmap contract to "Skicka en bild", or have B pass `label="Skicka en bild"`. I kept the contract text exactly.
6. `lib/chat/photo.test.ts` has `// @ts-expect-error` on its `./photo.ts` import (TS5097). If you enable `allowImportingTsExtensions` (agent C's `lib/slotDeals/rule.test.ts` has the same error today), that directive becomes an unused-directive error: delete that one comment line then.
7. Optional: B may import `SendPhotoButton` from `@/components/chat/SendPhotoButton`; it works even before the chat has loaded.

## Known risks

- Storage calls use a 10 s timeout (upload 20 s) instead of the 2.5 s database default. No other code deletes from `chats` or `chat_visitors` (checked in `app` and `lib`).
- With the AI off, visitors see Teo-only wording (no mention of Lumi) in the handover line and the photo step.
- The Supabase Storage JS calls (`list`, `remove`, `createSignedUrl`, `upload`) were not run against a real project; the first live upload should be checked once by the owner (send a photo, see it in Chats, delete the chat, confirm the folder is gone in Storage).
- Photos can hold anything the visitor chooses (faces, plates). They are private and deleted with the chat; the 12 month retention is the existing chat rule.
- A direct API client can upload an original PNG/WebP/JPEG with EXIF; only the website's own flow strips it. Only Teo sees these files.
- Rate limits are per visitor id and IP hash; a script can rotate visitor ids, bounded by the IP limit and the Vercel body limit.
- The Lumi button depends on the model calling `suggest_photo`; strict tool with an empty schema is untested against the live model.
- Nightly prune handles at most 500 stale chats per kind; more would take several nights.
- Desktop Chrome cannot decode HEIC; the visitor sees "Bilden gick inte att läsa" and can pick another picture (phones convert HEIC to JPEG when picking).
