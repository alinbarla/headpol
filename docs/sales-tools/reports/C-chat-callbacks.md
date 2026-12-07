# C: Chat teaser + "Ring mig upp" callbacks (report)

Agent C, 2026-12-07. Scope: `components/chat/**`, `lib/chat/knowledge.ts`, `lib/chat/prompt.ts`,
`app/api/callback/**`, `lib/callbacks/**`, `app/admin/callbacks/**`, `components/admin/callbacks/**`,
`app/api/admin/badges/route.ts`, `app/admin/page.tsx`, `components/booking/PageCta.tsx`, and the
callback retention in `app/api/cron/chat/route.ts`.

## Done

### Check 9: Teaser ("Lumi speaks first")
`components/chat/ChatTeaser.tsx`, rendered inside `ChatWidget`:
- **When it appears.** The text is static Swedish and never calls the AI. It shows after 20 s on a page, or 12 s on `/priser`, `/stralkastarpolering`, `/stralkastarrenovering`, `/ppf` and `/polering-ppf`. The timer restarts on client navigation (the widget lives in the layout). If the tab is in the background, it waits until the tab is visible.
- **Page-aware text.** Price, service, `/presentkort`, area (`/stralkastarpolering-*`) and default pages each get their own line. The plan's three lines are used verbatim.
- **Never on** `/bokningsbekraftelse`, `/integritetspolicy` or `/villkor`.
- **Only after consent.** It is part of the widget, and `LazyChatWidget` mounts the widget only after the cookie choice.
- **At most once per browser session.** The sessionStorage flag `sp-chat-teaser` is set when the teaser shows.
- **Not if the chat was used before.** It never shows if the visitor opened the chat before (the new localStorage flag `sp-chat-opened`, set when the chat opens) or has a stored chat (`sp-chat-v1`).
- **Never while the chat is open.** Once the chat opens in a page view, the teaser is gone for good.
- **Controls.** The × dismisses it; a click on the bubble opens the chat.
- **AI off.** The text comes from Teo, with Teo's avatar and the word "Skriv till mig här". It never says "direkt", and no copy promises a response time.
- **Reduced motion.** The entry animation and transitions are switched off under `prefers-reduced-motion` (its own rule; the bubble sits outside `.spc-panel`).
- **Phones.** The bubble sits above the launcher (`bottom: 82px`) and doesn't cover it. Pure CSS (`:has()`) hides it while a field has focus (the keyboard is up, e.g. in the booking form), while the header's mobile menu (`header details[open]`) is open, and while the callback dialog is open.
- **Look.** The CSS is in `chat.css` in the `spc-*` language: dark bubble, accent on hover, the same avatar and "who" label as the chat lines.

### Checks 8 and 10: "Ring mig upp"
- **`lib/callbacks/shared.ts`** (pure, so the form uses it too):
  - Choices `asap | today | evening | tomorrow` with Swedish and English labels, plus the status labels.
  - Swedish phone normalisation. It accepts `+46`, `0046`, `+46 (0)` and stray separators. Mobile numbers must be 10 digits, landlines 8–10. Numbers are stored as `070-123 45 67`, and `tel:+46…` links are built from them.
- **`lib/callbacks/store.ts`:**
  - create, list, count and update functions.
  - `listCallbacks` puts open requests first: New, then No answer, oldest first.
  - `countNewCallbacks` feeds the badge.
  - `callbackBookingPrefill(id)` is for the lead's booking-form patch.
  - `pruneOldCallbacks` deletes requests older than 12 months.
- **`lib/callbacks/notify.ts`.** After the response, it pushes to the owner (`Call back: <name> <phone>`, with the time choice and topic, opening `/callbacks`) and emails him via `sendOwnerMail`.
  - Every visitor field is HTML-escaped, links are removed and newlines collapsed.
  - The email is skipped after 10 requests in an hour (the push always goes).
  - Push and mail failures are each caught and logged.
- **`app/api/callback/route.ts`** (POST):
  - Same-origin check, `application/json` only, 4 kB body cap.
  - zod schema, including enums for the time choice and source.
  - Hidden honeypot field (JSON key `website`, DOM name `sp-extra` so autofill leaves it alone): if filled, it returns the same `{ok:true}` and stores and sends nothing.
  - Swedish phone validation.
  - Per-IP limit of 5 an hour, counted on `callback_requests (ip_hash, created_at)` with the existing `hashIp` from `lib/chat/flow.ts`. A missing IP shares the bucket `"none"`.
  - A repeat request for the same number within 30 minutes while still New returns ok and creates no second row.
  - It stores the row, then calls `after(() => notifyCallback(row))`, so the request never fails because of push or mail.
  - Uniform Swedish errors: `bad` (400), `phone` (400, the field message), `rate` (429), `server` (500). Nothing reveals other data.
  - The page is stored as the path only, never a query string.
- **One form, `components/chat/CallbackForm.tsx`, used in two places:**
  - **Fields.** Phone (required, `type=tel`), name (optional), "När passar det?" chips (Så snart som möjligt / Idag / Ikväll / Imorgon), and "Vad gäller det?" (optional). It validates the phone on the client with the same function and shows Swedish errors.
  - **Privacy line.** "Vi använder numret bara för att ringa upp dig. Integritet" links to `/integritetspolicy`. The form carries `data-no-track`, so the heatmap's document-wide typed-text capture (`HeatmapTracker.shouldRecordField`) skips its fields, keeping that line true.
  - **Success text.** "Tack! Teo ringer dig." with no time promise, plus the phone number for anyone who prefers to call.
  - **In the chat.** The ⋮ menu has a new item, "Ring mig upp", which switches the panel to a callback view with "Tillbaka till chatten".
  - **On pages.** `components/chat/CallbackButton.tsx` is a ghost pill button with a phone icon. It lazy-loads `CallbackDialog.tsx`, a native `<dialog>` in the chat look (accent header, × close, backdrop click and Escape close, the browser returns focus to the button).
  - **Independence from the chat.** The dialog does not depend on the chat widget, so it works before the cookie choice and when the chat is switched off.
- **`components/booking/PageCta.tsx`:**
  - `PageCtaButton` now renders a secondary "Ring mig upp" button right after a main booking CTA (variant `primary` with no custom `className`).
  - On ClusterPage that means the offer strip and the closing "Boka" box. The full-width button in PriceCards gets none.
  - `callback={false}` or `callback` overrides the default, and `PageCallbackButton` is exported for pages that place the button themselves.
- **Admin page `/callbacks`** (`app/admin/callbacks/page.tsx`, English):
  - **Filters.** To call (New + No answer, the default), New, No answer, Called, Booked, Closed, All.
  - **Order.** Open requests come first.
  - **Each request shows** the name, a big `tel:` link, a status pill, when it came in, the time choice, the topic, the source and page, and a note (click to edit).
  - **Actions.** Status buttons Called / No answer / Booked / Closed (and "Reopen" back to New), plus a "New booking" link to `/bookings/new?callback=<id>`. The link has no name or phone in the URL; see the requests below.
  - **Refresh.** The page auto-refreshes every 60 s.
- **Server actions** (`app/admin/callbacks/actions.ts`): `setCallbackStatusAction` and `saveCallbackNoteAction`.
  - They call `requireAdmin()` first and validate with zod (uuid, status enum, note ≤ 1000).
  - They call `logAdminAction("callback.status" | "callback.note")` with the id and status, or the note length only. No phone numbers go to the audit log.
  - They revalidate `/admin/callbacks` and `/admin`.
  - A status change stamps `handled_at`; Reopen clears it.
- **Badge.** `/api/admin/badges` now returns `callbacks` (the count of status `new`) next to the chat counts. Each count is read and caught on its own, so an unmigrated table can't zero the chat badge.
- **Home card** (`app/admin/page.tsx`). A "Call back · N" section lists open callbacks (New and No answer, up to 5, with a call link). It shows only when there are any, and a load failure gives an empty list. I also moved one `Date.now()` out of render there, because `react-hooks/purity` failed on that existing line.
- **Retention.** The nightly block (02:00–02:10 UTC) of **`app/api/cron/chat/route.ts`** now also runs `pruneOldCallbacks()` (deletes requests older than 12 months). It has its own try/catch, after the chat prune.

### Check 12: Lumi knows the new facts, and the copy languages
- **`lib/chat/knowledge.ts`** has a new section, "Presentkort, Ge bort-kort och Tack-kort" plus "Ring mig upp". It is built from the owner's `gift_card_settings` (`getGiftCardSettings()`), so values and validity follow Settings, cached for 10 minutes. It covers:
  - Every customer gets a giveaway card after each job. A first-time friend gets 200 kr off; the card is not for the giver.
  - The giver gets a thank-you card when the friend's job is completed (PPF, another car, or give it on).
  - Bought gift cards: any amount from 100 to 20 000 kr, no online payment, added to a job and paid after it, or arranged with Teo. See `/presentkort`.
  - The code `SP-XXXX-XXXX` is typed in the booking form, one per booking, and any remaining balance stays on the card.
  - Lumi can't check codes or balances and hands over to Teo.
  - Callbacks go through "Ring mig upp" in the ⋮ menu, or the button by the booking buttons, and Lumi never promises when Teo calls.
  - When the giveaway or reward setting is off, that line is left out.
- **`lib/chat/prompt.ts`** has two new rules: 13 (gift cards: answer from the facts, can't check codes, hand over) and 14 (suggest "Ring mig upp" and never promise a call time). This changes the cached system prompt once.
- **Copy languages.** All visitor copy is Swedish and all admin copy is English, including the owner push and email ("Call back: …"); see request 4.

## Files changed

New:
- `lib/callbacks/shared.ts`, `lib/callbacks/store.ts`, `lib/callbacks/notify.ts`
- `app/api/callback/route.ts`
- `app/admin/callbacks/page.tsx`, `app/admin/callbacks/actions.ts`
- `components/admin/callbacks/CallbackActions.tsx`
- `components/chat/Avatar.tsx` (Avatar and Chevron moved out of ChatWidget, unchanged)
- `components/chat/ChatTeaser.tsx`, `components/chat/CallbackForm.tsx`, `components/chat/CallbackDialog.tsx`, `components/chat/CallbackButton.tsx`

Edited:
- `components/chat/ChatWidget.tsx`: ⋮ "Ring mig upp" with the callback view, the teaser, the `sp-chat-opened` flag on open, Avatar import.
- `components/chat/chat.css`: teaser, callback form, dialog, reduced-motion rules.
- `components/booking/PageCta.tsx`: secondary callback button, `PageCallbackButton` export.
- `app/api/admin/badges/route.ts`: `callbacks` count.
- `app/admin/page.tsx`: "Call back" card, plus the `daysAgoIso` lint fix.
- `app/api/cron/chat/route.ts`: callback retention.
- `lib/chat/knowledge.ts`, `lib/chat/prompt.ts`: Lumi facts.

## How verified

- `npx tsc --noEmit --incremental false` on the whole project: clean, 0 errors, at the time of my last run (other agents were working in parallel).
- `npx eslint` on every file above: clean.
- The phone normaliser was run in a scratch script against 18 inputs. Valid: `+46`, `0046`, `+46 (0)`, `+46 070…`, 08 and 031 landlines. Rejected: 9- and 11-digit mobiles, foreign `+44`, letters, `46…` without a prefix, too short. Formatting and `tel:` were checked too.
- Routing was read in `proxy.ts`. The admin host rewrites any path to `/admin<path>`, so `/callbacks` reaches `app/admin/callbacks`. `/api/*` is outside the proxy matcher, so `/api/callback` is public on the site host.
- Per the rules I did not run `next build` or a dev server, and touched no database, push or mail. The UI is not checked in a browser.

## Known gaps / risks

- **"New booking" prefill.** It needs the lead's 3-line patch below. Until then the link opens an empty New booking form.
- **The rate limit is count-then-insert, not atomic.** A parallel burst from one IP could store a few more than 5 in the hour. An atomic gate would need an RPC (a migration). The honeypot and the duplicate-number check reduce noise.
- **Placement of the "Ring mig upp" button on pages.** It appears automatically after main booking CTAs on ClusterPage (offer strip and the final box, between "Boka" and "Ring"). The home page (`app/[locale]/page.tsx`) doesn't use `PageCtaButton`, so it has no page button. There the callback is reachable only via the chat ⋮ menu.
- **"Opened before" has two sources.** One is the new localStorage flag `sp-chat-opened`, written only when the visitor opens the chat (the chat itself only mounts after the cookie choice). The other is the existing `sp-chat-v1`. A visitor who opened the chat before this release, without writing, has neither and can see the teaser once.
- **"Once per session" means once per tab.** `sessionStorage` is per tab, so a link opened in a new tab can show the teaser once more (unless the chat was opened, which sets the localStorage flag).
- **Admin feedback.** Under the default "To call" filter, a row marked Called / Booked / Closed leaves the list on the same refresh, so its success toast may not be seen; the row disappearing is the feedback. A failed note save shows an error toast but closes the editor, so the typed text is lost.
- **The Home card lists all open callbacks**, not only today's: an unanswered request from yesterday is still to-do.
- **The teaser can be hidden for several reasons at once** (focus, menu, dialog). The `:has()` rules for focus and menu apply under 600 px only; on desktop the bubble never overlaps fields.
- **Untested until the migration is applied.** If `callback_requests` doesn't exist, the API returns the Swedish server error. Admin `/callbacks` shows the load error, and the badge and Home card show 0 / nothing.

## Requests for the lead

1. **`app/admin/bookings/new/page.tsx`** (not mine): read `?callback=<uuid>` for the prefill. The id is already validated in the helper.
   ```ts
   import { callbackBookingPrefill } from "@/lib/callbacks/store";
   // in NewBookingPage, replacing the prefill line:
   const callbackId = one(params.callback, 64);
   const prefill = callbackId ? await callbackBookingPrefill(callbackId) : await chatPrefill(one(params.chat, 64));
   ```
2. **Privacy policy (agent B, `app/[locale]/integritetspolicy`).** Mention two things:
   - Callback requests: phone, optional name, preferred time, topic and the page path, plus a salted IP hash for abuse limits. Used only to call back; deleted after 12 months.
   - Two new functional browser keys with no personal data, written only after the cookie banner is answered (accepted or declined, since the chat mounts either way): `sp-chat-opened` (localStorage, set when the visitor opens the chat) and `sp-chat-teaser` (sessionStorage, written when the greeting bubble appears).
3. **Optional.** Put `<PageCallbackButton />` (from `components/booking/PageCta.tsx`) next to the home page's booking CTA if the owner wants it there. If the automatic button after every main CTA on ClusterPage is too much, pass `callback={false}` on the offer-strip `PageCtaButton`.
4. **Push and email title.** The plan's product section says the push reads "Ring upp: <name> <phone>"; I used English ("Call back: <name> <phone>") per the standing rule that owner text is English. If you prefer the plan's wording, change the `headline` in `lib/callbacks/notify.ts` (one line).
5. **No migration changes needed.** The code uses `callback_requests` exactly as defined (`source` `site|chat`, statuses `new|called|no_answer|booked|closed`).
