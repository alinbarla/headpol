# Sales tools roadmap: round 2 (2026-12-07)

The main roadmap for the second round of sales tools. Every agent reports here: when its work is
done it writes `reports/round2-<letter>.md` and then changes **only its own row** in the status
table at the bottom to `done` (or `blocked: <reason>`). A final audit (`AUDIT-round2.md`) checks
the whole round. Round 1 (gift cards, callbacks, teaser, leads follow-up) is in `PLAN.md` / `AUDIT.md`.

> **Update 2026-12-07 (owner):** "Remove this feature completely" for "Lediga tider i veckan". The free-times strip and the empty-day slot discount were removed in 5f6d929 (picker, API, admin card and export, emails, confirmation page, Lumi). No booking ever used the discount; the `bookings.slot_discount_ore` column stays (all 0). Do not bring it back unless the owner asks.

## Owner request (2026-12-07, own words where it matters)

1. **"Skicka en bild"**: never required. Lumi may *suggest* sending a photo of the headlights in the
   chat. When the visitor sends one, **Teo gets it automatically instead of Lumi and gets notified**.
2. **"Underkänd på besiktningen?"**: a page for people whose car failed inspection because of the
   headlights (deadline, books fast, fits Google Ads).
3. **Add PPF at booking**: after someone picks polishing, offer to add PPF film in one click.
4. **Business customers page**: dealers, rental firms, taxi fleets; volume price and a contact form.
5. **"Lediga tider i veckan"**: show the next free times, with a small discount for empty slots.
6. **Reminders by email, not SMS**, and not the day before ("many bookings are made same day"):
   **5 hours before if more than 5 hours are left when booking, 1 hour before if less than 5 hours.**

## Lead decisions (from the code and the data; agents follow them)

- **PPF add-on = switch to the `polering-ppf` combo at catalog price**: +1700 kr on top of polishing
  (899 → 2599), 199 kr cheaper than buying both. The "+1000 kr" in the chat was a mistake; never
  invent a price. Prices only from `lib/products.ts`. Read `docs/ppf-product-swap.md` first.
- **Besiktning**: upgrade the existing page `stralkastare-besiktning` (it is an ad landing page, in
  `lib/content/slugs.ts`). No second URL. Every rule about inspections/deadlines must be verified
  against an official source (Transportstyrelsen or an inspection company) and cited in the report;
  if it can't be verified, leave it out.
- **Business page**: the owner gave no volume prices, so **no figures**. Wording: one price for the
  whole fleet, ask for a quote. Form goes into the existing **Callbacks** inbox with `source='business'`.
- **Slot deal (discount)**: production data, last 120 days: 21 bookings on 17 days, 10 of them
  booked less than 24 h ahead (5 under 5 h). Almost every day is "empty", so a plain empty-slot
  discount would be a price cut on most sales. Rule: **100 kr off a slot on a day with no active
  booking, at least 2 calendar days ahead and at most 7** (Stockholm dates). Same-day and
  next-day bookings keep full price. Owner-editable in admin (on/off, amount, min/max days).
  Computed **on the server only**, stored in its own column `bookings.slot_discount_ore`
  (`discount_ore` stays gift cards only). Order: catalog price → slot deal → gift card reservation
  on what is left; never below 0; frozen on reschedule (a reschedule never re-prices).
- **Reminders**: one reminder per booking, replacing the 16:00 day-before run.
  - Lead time = start − created_at (Stockholm wall time for the start).
  - If lead time > 5 h, send at start − 5 h. If that moment is in quiet hours (21:00–07:00 Stockholm),
    send at 20:00 the evening before instead.
  - Otherwise send at start − 1 h.
  - Never send a reminder less than 1 h after the booking was made (no reminder right on top of the
    confirmation): fall back from the 5 h mark to the 1 h mark, then to no reminder.
  - Skip if the start is less than 15 min away, or the booking is not pending/confirmed.
  - Cron every 10 minutes. Reschedule clears `reminder_sent_at`. Wording says "idag kl 14:00" /
    "i morgon kl 08:00", never a fixed "tomorrow".
- **Photo**: resized in the browser (max 1600 px, JPEG, strips EXIF/location) to stay far under
  Vercel's ~4.5 MB body limit; server re-checks type by magic bytes and size. Private storage bucket,
  signed URLs for admin only. An upload hands the chat to Teo (same as "Prata med Teo") with a push;
  the AI never receives the image. No response-time promise anywhere. Files are deleted when the
  chat is deleted or pruned.

## Standing rules (every agent)

- Next.js 16.2.9: read the relevant guide in `node_modules/next/dist/docs/` before writing code.
- Visitor text in **Swedish**, owner/admin text in **English**. Chat keeps Digly's look (`spc-*`).
- **Never** create records in production or email/push real people. No `.env.local`, no dev
  server, no `next build` (the lead builds once). Types: `npx tsc --noEmit --incremental false`.
  Lint your files: `npx eslint <files>`. Pure-rule tests: `node --test <file>.test.ts` (Node 26
  strips types; pure modules use **relative imports only** and no `server-only`).
- Never commit, push, apply migrations, touch Vercel or Google Ads. Never enter or copy API keys.
- **Edit only the files your brief owns.** Need something elsewhere: write it under
  "Requests for the lead" in your report. Migrations: your own file only, never applied by you.
- No review-request emails. No live Google Places calls in page renders. No response-time promises.
- Windows: the Bash tool eats backslashes. Write scripts with the Write tool, run them with node.
- ECC skills worth loading: `ecc:backend-patterns`, `ecc:frontend-patterns`, `ecc:security-review`,
  `ecc:postgres-patterns`, `supabase-postgres-best-practices`, `ux-writing`, `ecc:tdd-workflow`.

## Shared contracts

- **`SendPhotoButton`** (agent A creates `components/chat/SendPhotoButton.tsx`, client component):
  `export function SendPhotoButton({ label = "Skicka en bild till Lumi", className }: { label?: string; className?: string })`.
  Clicking it dispatches `window.dispatchEvent(new CustomEvent("spc:open", { detail: { view: "photo" } }))`;
  the chat widget listens, opens and shows the photo step. Agent B may import it on its pages.
- Migration files (one per agent, the lead applies them in order):
  A `supabase/migrations/202612080101_chat_photos.sql`, B `202612080102_business_leads.sql`,
  C `202612080103_slot_deals.sql`, D `202612080104_reminders.sql` (D: only if needed).
  Service-role only, RLS on, idempotent (`if not exists`), no data changes to existing rows.
- Settings cards: agents create a card component; the **lead** wires it into
  `app/admin/settings/page.tsx`.

## Agents and file ownership

### A: Photo to Teo (chat)
Owns: `components/chat/**`, `lib/chat/**`, `app/api/chat/**`, `app/admin/chats/**`,
`components/admin/chats/**` (if any), `app/api/cron/chat/route.ts`, migration 0101.
Build: camera/attach button in the composer and a "Skicka en bild" chip; `SendPhotoButton` + event
listener; browser resize; upload route with session ownership check, rate limit, magic bytes, size
cap; private bucket `chat-photos` (create in the migration); message rows that carry the photo;
upload = handover to Teo + push "Photo from a visitor"; admin thread shows the image (signed URL);
delete files on chat delete and prune; Lumi's prompt/knowledge: suggest a photo when the visitor
is unsure whether polishing will help, never required, Lumi cannot see photos.

### B: Pages (besiktning + business)
Owns: `lib/content/**`, `components/content/**`, `app/[locale]/[slug]/**`, new
`app/[locale]/foretag/**`, `app/api/callback/**`, `lib/callbacks/**`, `app/admin/callbacks/**`,
`components/admin/callbacks/**`, `components/booking/PageCta.tsx`, `components/layout/Footer.tsx`,
`components/layout/SiteHeader.tsx`, `app/sitemap.ts`, migration 0102.
Build: "Underkänd på besiktningen?" conversion upgrade of `stralkastare-besiktning` (verified facts,
deadline angle, booking CTA, Ring mig upp, `SendPhotoButton`); `/foretag` page (no figures) with a
form (company, contact, phone, email, fleet size, message, consent line) saved as
`callback_requests` with `source='business'` + new columns; admin Callbacks shows business
requests clearly; push text for business; sitemap + footer link.

### C: Booking (PPF add-on + free times + slot deal)
Owns: `components/booking/**` except `PageCta.tsx` and the gift card files, `lib/availability.ts`,
`lib/booking.ts`, `lib/bookingRules.ts`, `app/api/bookings/**`, `app/[locale]/page.tsx`
(home), `app/admin/bookings/**`, `app/api/admin/export/route.ts`, new `lib/slotDeals/**`
(pure rule + test + settings), new `components/admin/settings/SlotDealSettingsCard.tsx` and its
server action file, migration 0103.
Build: one-click "Lägg till PPF-folie (+1700 kr)" after polishing is picked (switches to the combo);
"Lediga tider i veckan" strip that shows the next free times and marks deal slots (−100 kr),
clicking one preselects it in the picker; server-side slot deal (rule above) with
`slot_discount_ore`; booking amount order catalog → deal → gift card; admin booking view + CSV show
the deal. Report the confirmation-email line you need (lead adds it in `lib/bookingNotify.ts`).

### D: Reminders (email)
Owns: `app/api/cron/reminders/route.ts`, `vercel.json`, `lib/bookingNotify.ts`,
`lib/bookingLifecycle.ts`, `app/admin/actions.ts`, any customer reschedule route, new
`lib/reminders/**` (pure rule + test), migration 0104 (only if needed).
Build: the reminder rule above as a pure function with table tests (5 h / 1 h / fallback / quiet
hours / midnight crossing / both DST changes / < 15 min / status); cron every 10 min that finds due
reminders and marks each one; reschedule clears `reminder_sent_at`; reminder email wording with
relative day; remove the day-before run.

## Status (each agent edits only its own row)

| Agent | Scope | Status | Report |
|---|---|---|---|
| A | Photo to Teo | done | reports/round2-A.md |
| B | Besiktning + business pages | done | reports/round2-B.md |
| C | PPF add-on + free times + slot deal | done; free times + slot deal REMOVED 2026-12-07 (5f6d929), PPF add-on kept | reports/round2-C.md |
| D | Email reminders 5 h / 1 h | done | reports/round2-D.md |
| Audit | Code, security, database | done | AUDIT-round2.md |
| Lead | Wiring, migrations, build, deploy | done (93cfc4c, migrations 0101–0104 applied 2026-12-07; SEO fixes 6d112db) | this file |
