# Sales tools plan (2026-12-08)

Owner request (2026-12-07): build every sales tool proposed — gift cards (no Stripe, pay after
the job), a reward for both the giver and the user of a gift card, Lumi speaking first, "Ring mig
upp" callbacks, and follow-ups for Leads. Agents build, each reports in `reports/<agent>.md`, a
final auditor checks the whole work (`AUDIT.md`). Status table at the bottom.

## Standing rules (every agent)

- Next.js 16.2.9: read the relevant guide in `node_modules/next/dist/docs/` before writing code.
- Visitor-facing text in **Swedish**, owner/admin text in **English**.
- Website chat keeps Digly's look (components/chat/chat.css `spc-*`), and never promises a response time.
- **Never** create records in production (no test bookings, chats, cards, callbacks, emails to real
  people). There is no `.env.local`; do not create one, do not start dev servers, do not run
  `next build` (the lead runs the build once). Check types with
  `npx tsc --noEmit --incremental false` and lint your own files with `npx eslint <files>`.
- Never commit, push, apply migrations or touch Vercel. Never enter or copy API keys.
- Edit only the files your brief owns. Need a change elsewhere? Write it in your report under
  "Requests for the lead".
- No review-request emails. No live Google Places calls in page renders.
- Windows: the Bash tool eats backslashes. Write scripts with the Write tool, then run them with node.
- Skills worth loading: `ecc:backend-patterns`, `ecc:frontend-patterns`, `ecc:security-review`,
  `ecc:postgres-patterns`, `supabase-postgres-best-practices`, `ux-writing`, `frontend-design`.
  Reward design references: `C:\Users\nydat\.agents\skills\referrals\SKILL.md` and
  `C:\Users\nydat\.agents\skills\referral-abuse-guardrails\SKILL.md`.

## Foundation (done by the lead, do not rewrite)

- `supabase/migrations/202612080001_sales_tools.sql`: `gift_cards`, `gift_card_redemptions`,
  `bookings.discount_ore`, `callback_requests`, `dropped_visitors.followup_sent_at`. Service-role only.
- `lib/giftcards/settings.ts`: owner-editable rules (settings key `gift_card_settings`).
- `lib/bookingNotify.ts`: `sendSiteMail({to, subject, html, text?, attachments?})` (throws on failure)
  and `MailAttachment`. `escapeHtml` is exported.
- `lib/bookingLifecycle.ts`: `onBookingStatusChanged(id, previous, next)`, called with `after()` from
  `setBookingStatusAction` and `cancelBookingAction`. It calls `handleBookingCompleted` /
  `releaseBookingReservation` in `lib/giftcards/lifecycle.ts` (stubs, agent A implements).
- Admin nav (`components/admin/AdminShell.tsx`): Sell → Callbacks `/callbacks`, Leads, Gift cards
  `/gift-cards`, Payments. The badge poll reads `callbacks` (number of `new` requests) from
  `/api/admin/badges`.

## Product decisions

### Gift cards (pay after the job, no online payment)

Code format `SP-XXXX-XXXX` (alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, crypto random, retry on clash).

| Kind | When it is created / sent | Value | Valid | Who can use it |
|---|---|---|---|---|
| **giveaway** ("Ge bort-kort") | Automatically when Teo marks a job **Completed**: emailed with the PDF to that customer, to give to a friend | 200 kr (setting) | 6 months (setting) | First-time customers only (no earlier Completed booking with the same email or phone), never the giver |
| **paid** ("Presentkort") | (1) Teo adds it to a booking ("customer buys a gift card at the job") → `pending`, issued and emailed when that job is **Completed** (paid together with the job). (2) Teo creates it by hand in admin after payment (Swish/cash) → issued at once. (3) Website request form on /presentkort → `pending` request, Teo collects payment, then presses "Issue & send" | any 100–20 000 kr chosen by buyer/Teo | 24 months (setting) | Anyone; remaining balance stays on the card |
| **reward** ("Tack-kort") | When a giveaway or paid card is used on a booking Teo marks **Completed**, the card's owner (the giver/buyer) gets one, emailed with PDF | 200 kr (setting) | 12 months (setting) | Anyone (the giver themself, another car in the family, or given on). Never earns a further reward |

Reward for both sides:
- **The one using the card** gets its value off the job, and after their job is Completed they get
  their own giveaway card (so every happy customer becomes a giver: "Ge 200 kr, få 200 kr").
- **The one giving the card** gets a 200 kr thank-you card when the friend's job is Completed (not
  when it is booked). Pitch it as useful to someone whose headlights were just done: PPF-skydd for
  the newly polished headlights, the family's other car, or give it on.
- Guardrails: one code per booking; a card is reserved on one open booking at a time; giveaway only
  for first-time customers; giver can't use their own giveaway card (email or phone match); reward
  only if the user isn't the giver (email/phone); at most 5 rewards per giver email per 365 days
  (setting); no rewards for reward cards; no backfill for jobs completed before launch; code
  checks rate-limited per IP; uniform error messages so codes can't be enumerated.

Money: `bookings.price_ore` stays **the amount to collect after the job** (product price minus the
card), `bookings.discount_ore` records what the card took off. Reserve at booking time, spend
(balance down, redemption `redeemed`) only when the booking is Completed, release on
cancel / no-show / expired, move the reservation when a booking is rescheduled. A paid card added
to a booking adds its value to what Teo collects (shown on the booking and Payments), and it is
issued when the job is Completed.

Email + PDF: subject and body in Swedish, plain-text alternative, PDF attached
(`presentkort-SP-XXXX-XXXX.pdf`). PDF: one landscape page (gift-card proportions), dark brand
look (#111 background, beam yellow #fff326 accent, as on the site), wordmark, "PRESENTKORT", the
value in big type, the code, optional recipient name + message, "Giltigt t.o.m. <date>", how to use
it (book at stralkastarpolering.se and type the code, or call 076-344 11 68), and a QR code to
`https://www.stralkastarpolering.se/presentkort#kod=<CODE>` (fragment, see AUDIT F13) (check the real site URL constant in
`lib/seo.ts`). åäö must render. Pure JS only (`pdf-lib` + `qrcode`), must run on Vercel's Node runtime.
Sending never blocks or undoes a status change; failures are stored in `email_error` and admin
offers "Resend".

### Lumi speaks first (teaser)

Static Swedish text, no AI cost. After 20 s on a page (12 s on pricing/service pages), once per
browser session, only after the widget is mounted (it already mounts only after the cookie choice),
never while the chat is open or if the visitor opened it before. A small bubble next to the
launcher with Lumi's avatar, a close ×, and a click that opens the chat. Page-aware text, e.g.
pricing: "Undrar du vad det kostar för din bil? Fråga mig, jag svarar direkt."; /presentkort:
"Vill du ge bort ett presentkort? Jag hjälper dig."; default: "Hej! Har du frågor om dina
strålkastare? Fråga mig här." When AI is off (Teo only), the text comes from Teo and makes no
time promise. Respects reduced motion. Hidden on phones while the keyboard/menu is open.

### "Ring mig upp" callbacks

A one-step form: phone (required), name (optional), when ("Så snart som möjligt", "Idag",
"Ikväll", "Imorgon"), an optional short topic. Entry points: the chat ⋮ menu ("Ring mig upp"),
and a secondary button next to the booking CTA (`PageCta`). Stored in `callback_requests`;
push to Teo's phone ("Ring upp: <name> <phone>") and owner email; admin `/callbacks` page with
call link (`tel:`), status buttons (Called, No answer, Booked, Closed), note, and a "New booking"
link prefilled with name + phone; Home page card with today's open callbacks; sidebar badge.
Rate limit per IP (5/hour) plus a hidden honeypot field; Swedish validation messages; a privacy
line linking Integritet. Delete requests older than 12 months.

### Leads follow-up

On Leads (`/mail-list`), each lead without a booking gets "Send follow-up": opens an editable
Swedish email (subject + body prefilled from a template using their name and the service they
looked at), Teo presses Send, `followup_sent_at` is stamped and shown; one follow-up per lead (a
second needs an explicit "Send again" confirm). No bulk send, no automatic send. Template offers
help booking, mentions the current price and the phone number, and a reply-to Teo. Note to owner:
these people typed their email in the booking form under analytics consent, not marketing
consent — one personal, owner-sent follow-up about their own unfinished booking is the safe limit.

## Agents and file ownership

### A — Gift card engine + admin (general-purpose, runs first)
Owns: `lib/giftcards/**` (keep `settings.ts` API), `app/admin/gift-cards/**`,
`components/admin/giftcards/**`, `app/api/admin/gift-cards/**`, `app/admin/actions.ts`,
`app/admin/bookings/[id]/page.tsx`, `components/admin/BookingActions.tsx`,
`app/admin/settings/**` (Gift cards card), `app/admin/payments/page.tsx`, `lib/admin/data.ts`,
`lib/admin/csv.ts`, `lib/supabase/server.ts`, `package.json` / `package-lock.json`
(`npm install pdf-lib qrcode` + `@types/qrcode`).
Delivers: code generator; `createGiftCard(input)` (all kinds, used by admin and B's request form);
`issueGiftCard(id)` (activate, set expiry, render PDF, email, stamp); PDF renderer
(`renderGiftCardPdf(card)` → `Uint8Array`); Swedish email HTML/text per kind;
`checkCodeForBooking({code, email, phone, priceOre})` → `{ok, card, discountOre} | {ok:false, reason}`;
`reserveCode(...)` (atomic, unique open reservation), `handleBookingCompleted`,
`releaseBookingReservation`, reschedule move; admin page `/gift-cards` (list with filters,
create by hand, issue & send, resend, download PDF, cancel, see redemptions and rewards), booking
detail panel (applied code + discount, "Add gift card to this job"), Settings card for
`gift_card_settings`, Payments showing discount. Proves the PDF by writing a sample to
`docs/sales-tools/sample-giftcard.pdf` (fake code `SP-TEST-0000` is not valid format — use
`SP-DEMO-2345`), and email HTML samples to `docs/sales-tools/samples/`.

### B — Website side of gift cards (general-purpose, starts after A)
Owns: `/presentkort` page (find how pages are routed in `app/[locale]/**`), `app/api/giftcards/**`
(public code check, request form), `components/booking/**` except `PageCta.tsx`,
`app/api/bookings/route.ts` (apply the code server-side; release on hold expiry),
`messages/**`, `app/[locale]/villkor/**`, `app/[locale]/integritetspolicy/**` (gift cards and
callbacks), sitemap/nav/footer links, `lib/bookingConfirmation.ts`, `components/booking/BookingConfirmationView.tsx`,
confirmation-email part of `lib/bookingNotify.ts` (show the discount). Uses A's lib, never
duplicates it.

### C — Chat teaser + callbacks (general-purpose, parallel with A)
Owns: `components/chat/**`, `lib/chat/knowledge.ts`, `lib/chat/prompt.ts` (add gift card + callback
facts from this plan), `app/api/callback/**`, `lib/callbacks/**`, `app/admin/callbacks/**`,
`components/admin/callbacks/**`, `app/api/admin/badges/route.ts`, `app/admin/page.tsx` (Home card),
`components/booking/PageCta.tsx`, a cleanup of old callbacks in an existing cron route of C's
choice (say which).

### D — Leads follow-up (general-purpose, parallel with A)
Owns: `app/admin/mail-list/**`, `lib/leads/**`, `components/admin/leads/**`,
`lib/analytics/droppedVisitors.ts` (only if needed to read `followup_sent_at`).

### Final auditor (ecc:code-reviewer, plus ecc:security-reviewer and ecc:database-reviewer)
Reviews the full diff against the acceptance checks below, not the agents' reports.

## Acceptance checks

1. `npx tsc --noEmit`, `npx eslint`, `next build` pass.
2. Migration is valid SQL, idempotent, service-role only; a rolled-back self-test passes.
3. Marking a job Completed twice issues one giveaway card and sends one email; a failing email
   leaves the status change in place and shows "Resend".
4. A code can't be used twice, can't be reserved on two open bookings, giveaway codes refuse
   returning customers and the giver; balance never goes below 0; cancel/no-show releases.
5. `price_ore` on a booking with a code = product price − discount; Payments/CSV agree.
6. Giver reward fires only on the friend's Completed job, at most once per used card, capped per year.
7. PDF renders åäö, value, code, expiry, QR; email has HTML + text + PDF.
8. Code check and callback endpoints are rate-limited and leak nothing (uniform errors).
9. Teaser: once per session, after consent, dismissible, no AI call, reduced-motion safe.
10. Callback: push + email to owner, admin list with statuses, badge, privacy line.
11. Leads follow-up: owner-pressed only, editable, stamped, one per lead unless confirmed.
12. Swedish visitor copy, English admin copy, terms + privacy updated, Lumi knows the new facts.

## Status

| Agent | Status | Report |
|---|---|---|
| Lead foundation | done | this file |
| A gift card engine | done (requests: CSV discount columns, atomic spend — lead) | reports/A-giftcards.md |
| B website gift cards | done | reports/B-website.md |
| C teaser + callbacks | done (lead applied request 1; 2 goes to B) | reports/C-chat-callbacks.md |
| D leads follow-up | done (lead applied its requests 1, 2, 4) | reports/D-leads.md |
| Final audit | pending | AUDIT.md |
