# Final audit (2026-12-07)

Three ECC auditors reviewed the full uncommitted diff against `PLAN.md`, reading code, not the builders' reports:
`ecc:code-reviewer` (correctness, verdict **SHIP**, no critical/high), `ecc:security-reviewer` (no critical),
`ecc:database-reviewer` (no critical; migration valid, idempotent, service-role only; self-test runnable).
Lead checks: `tsc` clean, `next build` passes, eslint errors only in untouched older files
(heatmap, visitors, ReplayPlayer, LazyReplayBridge, compare-reveal). Browser (local, no database):
/presentkort renders in Swedish, the teaser appears after ~12 s on a service page, "Ring mig upp"
dialog opens on a phone-sized screen. PDFs render åäö, value, code, expiry and QR.

## Fix list (decided by the lead) — status

| # | Source | Finding | Decision |
|---|---|---|---|
| F1 | DB H1, DB M2 | `reserveCode` can leave a reservation open with no discount; release/move can free the card but keep the discount | Fix: reserve, release and move each in one SQL transaction (functions in the migration) |
| F2 | DB H2, Code M1 | A failed spend/issue on Completed is never retried; stuck reservations lock cards | Fix: run completion whenever status is set to Completed (all steps idempotent) + reconcile pass in a cron |
| F3 | DB M1, Code L4 | Discount base includes a paid add-on card | Fix: discount base = catalog product price; confirmation strike-through from product price |
| F4 | Sec H1, Sec M1, DB L5 | Reward farming with a cheap card; first-time rule bypass with new email/phone; one person holding giveaway codes on several open bookings | Fix: reward = min(reward setting, amount actually redeemed); first-time check also matches address/postal code; refuse a giveaway code if the same person has another open booking with a giveaway code |
| F5 | Sec M2 | Rate limits trust leftmost X-Forwarded-For | Fix: prefer `x-vercel-forwarded-for`, then `x-real-ip`; global hourly cap on code checks |
| F6 | Sec M3 | Callback flood → unlimited pushes | Fix: global hourly push cap, then one summary push |
| F7 | Sec M4, Code L7 | Order form emails a receipt to any typed address; loose email regex | Fix: no receipt email (on-page confirmation; Teo contacts the buyer); strict email validation |
| F8 | Sec L2 | Code shown in clear on the confirmation page | Fix: mask to last 4 |
| F9 | Sec L3, Code L6 | Card codes and SMTP errors in logs / audit log | Fix: log ids, mask codes in audit details, truncate SMTP errors |
| F10 | DB L1, L2, L3 | Indexes, `search_path`, lock timeout | Fix: `parent_card_id` and `callback_requests(created_at)` indexes, `public, pg_temp`, `lock_timeout`, normalise owner_email to lower case and query with eq |
| F11 | DB M4, Sec L5 | Deleting a booking erases spend history | Fix: redemption `booking_id` nullable, `on delete set null`; self-test updated |
| F12 | DB L6 | Deleting bookings cancels pending giveaway/reward cards too | Fix: only `kind = 'paid'` |
| F13 | Code M2 | `?kod=` code could reach analytics | Fix: links/QR use `#kod=`; still accept `?kod=` |
| F14 | Code L7 | Booking form re-checks the code on every service change (burns the rate limit) | Fix: one check returns what is needed for every service |
| F15 | Code L8 | Teaser stays visible after navigating to a quiet page | Fix |
| F16 | DB self-test | Balance not asserted; rollback depends on the client | Fix: assert balance + used; end with a deliberate exception |
| — | Sec L1 | Booking POST with a giveaway code reveals "returning customer" | Accepted: needs a valid giveaway code, rate-limited, low value; keeps the clear Swedish refusal |
| — | DB M3, Code L5 | Cancelling an already Completed booking doesn't re-credit the card | Intended (the job was done); comment added |
| — | Sec L4 | IP hash salt reuses the service key | Accepted for now (pre-existing chat code) |
| — | Sec L6 | Gift card personal data never pruned | Accepted: bought cards are accounting records (7 years); revisit with the accountant |
| — | Code L7 | Rate limiter count-then-insert, fails open on DB error | Accepted: best-effort limiter |

Fix-agent results and the lead's re-verification are appended below.

## Fix agent results

Verification: `npx tsc --noEmit --incremental false` clean (whole project); `npx eslint` on every touched file:
0 errors (3 old warnings in `app/admin/actions.ts` / `BookingPicker.tsx`, not from these fixes). Samples re-rendered
with `node_modules/.bin/jiti docs/sales-tools/render-samples.ts` (no database). **Not executed: the migration and the
self-test** (no database may be touched). The SQL was desk-checked only; the lead must apply the migration and run
`docs/sales-tools/selftest-giftcards.sql` (expected end: `ERROR: SELFTEST PASSED (rolled back on purpose)`).

| # | Status | Files | How |
|---|---|---|---|
| F1 | done | `supabase/migrations/202612080001_sales_tools.sql`, `lib/giftcards/engine.ts` | New SQL functions `reserve_gift_card`, `release_gift_card_reservation`, `move_gift_card_reservation` (and `spend_gift_card_redemption` reworked) lock booking → card → redemption, check status/balance/expiry/open reservation under the lock, write the redemption and `price_ore`/`discount_ore` together, return refusals as an outcome and raise on any row-count or discount mismatch; `reserveCode` / `releaseReservationForBooking` / `moveBookingReservation` keep their names, return shapes and visitor messages and call them (person rules stay in TS before the call; unique indexes remain the backstop). `cancelGiftCard` releases through the same function. |
| F2 | done | `lib/bookingLifecycle.ts`, `lib/giftcards/lifecycle.ts`, `app/api/cron/chat/route.ts`, migration | Completion runs on every save of Completed (steps verified idempotent, listed in the lifecycle header). No backfill: the migration writes `settings.gift_cards_launched_at` once; a re-save or the reconcile only issues giveaway/reward cards for jobs dated on/after that day. `reconcileGiftCards()` runs hourly inside the 10-minute chat cron (isolated try, `maxDuration` 60): releases orphan reservations, spends reservations on Completed jobs, releases them on cancelled/no-show/expired, re-runs completion for jobs since launch (45-day window, 100 newest jobs) missing a giveaway, a pending card or a reward (rewards only 14 days back); max 5 bookings per run; logs counts + booking ids, no codes. Gap: a card activated whose email never went out because of a crash between the two (no `email_error` stamped) is not picked up; it shows as active with no "emailed" stamp and needs a manual Resend. |
| F3 | done | `app/admin/gift-cards/actions.ts`, `lib/bookingConfirmation.ts`, `components/booking/BookingConfirmationView.tsx` | Admin "apply code" uses the service's catalog price (capped by the booking price), not `price_ore` with a paid add-on; the web route already used the catalog price. Confirmation strike-through shows the product price (`productPriceOre`). |
| F4 | done | `lib/giftcards/rules.ts`, `lib/giftcards/engine.ts`, `lib/giftcards/lifecycle.ts`, `app/api/bookings/route.ts`, `app/admin/gift-cards/actions.ts`, `lib/giftcards/email.ts`, `app/[locale]/villkor/page.tsx`, `lib/chat/knowledge.ts` | Reward value = `min(reward setting, amount redeemed on that job)` (`rewardValueFor`). First-time check also matches normalised street + postal code against earlier Completed bookings (`samePlace`). New refusal `giveaway_held` (uniform visitor text) when the same email/phone/address holds another giveaway code on an open booking. Copy now says the thank-you card is "upp till" the setting. **Note for the lead:** the address rule also refuses a genuine new customer at the same street address + postal code as an earlier customer (e.g. two flats sharing a street number without a flat number). |
| F5 | done | `lib/analytics/rateLimit.ts`, `app/api/giftcards/_lib/guard.ts`, migration | `clientIpFromRequest` prefers `x-vercel-forwarded-for`, then `x-real-ip`, then leftmost XFF (shared by analytics, bookings, chat, callbacks). Code checks get a global cap of 400/hour (in memory + `chat_hits`, new index `chat_hits(kind, created_at)`), generous because bookings with a code count too. Trade-off: a few IPs can use up the global cap, and for the rest of that hour real bookings that carry a code get the Swedish rate-limit refusal (bookings without a code are not affected). |
| F6 | done | `lib/callbacks/notify.ts`, `lib/callbacks/store.ts` | Push only while ≤ 15 requests in the hour; exactly one summary push when the count first reaches 16; nothing after that hour-window. Owner email cap unchanged (10). |
| F7 | done | `app/api/giftcards/request/route.ts`, `components/booking/GiftCardRequestForm.tsx` | Buyer receipt email removed (helpers and imports too); the page already confirms in Swedish (Teo contacts you about payment, card emailed once paid, no time promise) and now adds that the page is the confirmation. Email validated with `z.email()` plus a refusal of `,;<>"` and whitespace. |
| F8 | done | `lib/bookingConfirmation.ts`, `lib/giftcards/code.ts` | Code masked server-side to `SP-••••-XXXX` (`maskGiftCardCode`) before it reaches the page. |
| F9 | done | `lib/giftcards/engine.ts`, `lib/giftcards/lifecycle.ts`, `app/admin/gift-cards/actions.ts`, `app/api/admin/gift-cards/[id]/pdf/route.ts`, `app/api/giftcards/request/route.ts`, `lib/callbacks/notify.ts`, `lib/bookingNotify.ts` (`sendOwnerMail` error log) | Logs carry card/booking ids, never codes; audit-log details carry masked codes; SMTP/DB errors cut to one line of 200 chars (`shortError`); the owner's request email shows the masked code. |
| F10 | done | migration, `lib/giftcards/engine.ts`, `lib/giftcards/lifecycle.ts` | Indexes `gift_cards(parent_card_id)`, `callback_requests(created_at)`; `search_path = public, pg_temp` on all four functions; `lock_timeout` 5s for the migration session and on each function; `owner_email` stored lower-case in `createGiftCard`, the reward cap queries it with `eq`, and the index is now plain `owner_email` instead of `lower(owner_email)`. |
| F11 | done | migration, `lib/giftcards/types.ts`, `lib/giftcards/engine.ts`, `app/admin/actions.ts`, self-test | `gift_card_redemptions.booking_id` nullable, unique, `on delete set null`; TS type `string \| null`, release handles a null booking. Booking delete now releases open reservations first (`releaseReservationsForBookings`); the reconcile releases any reserved row left with a null booking. Self-test section 10 asserts the row survives with a null booking_id. |
| F12 | done | `lib/giftcards/engine.ts` | `cancelPendingCardsForBookings` only voids `kind = 'paid'`. |
| F13 | done | `lib/giftcards/pdf.ts`, `lib/giftcards/email.ts`, `components/booking/giftCode.ts`, samples | QR and email buttons use `/presentkort#kod=CODE`; the client reads `#kod=` (and still `?kod=`), stores it in sessionStorage and strips it, leaving other fragments such as `#booking` alone. Re-rendered `sample-giftcard*.pdf` and `samples/email-*`. A fragment is never sent to the server, and the site's own attribution records path + query only. Not ruled out: GA4/GTM `page_location` may include the fragment if Google's tag fires before the page strips it (GTM is deferred to after window load + idle, so normally the code is already gone). |
| F14 | done | `app/api/giftcards/check/route.ts`, `components/booking/giftCode.ts`, `components/booking/BookingPicker.tsx` | The check runs once against the dearest service and returns `discounts` per service (still no balance); the picker's check key is code + attempt only, so changing service makes no new request. |
| F15 | done | `components/chat/ChatTeaser.tsx` | The bubble is hidden in render whenever the current path is a quiet page. |
| F16 | done | `docs/sales-tools/selftest-giftcards.sql` | No `begin`/`rollback`; the DO block ends with `raise exception 'SELFTEST PASSED (rolled back on purpose)'` outside any handler. Asserts balance 0 + `used` after a full spend, function privileges + pinned search_path, reserve (money set), reserve twice refused / idempotent on the same booking, release restores money once, re-reserve reuses the released row, move moves row and money, a discount mismatch raises, a spent card is neither reservable nor released. |

Also changed outside the F-items' obvious files: `docs/sales-tools/PLAN.md` line 77 (QR link now `#kod=`), `app/api/cron/chat/route.ts` `maxDuration` 30 → 60 (room for the hourly reconcile), `lib/bookingNotify.ts` owner-mail error log shortened. Pure rule helpers (`normalizeStreet`, `normalizePostalCode`, `samePlace`, `rewardValueFor`, `maskGiftCardCode`) were asserted with a throw-away jiti script, and `docs/sales-tools/check-giftcard-rules.ts` still passes (12 checks).

What the lead must do: apply `202612080001_sales_tools.sql`, then run the self-test (it must end with the
"SELFTEST PASSED (rolled back on purpose)" error and print the `ok -` notices). The migration also inserts the
`gift_cards_launched_at` settings row (kept on re-runs), which is the no-backfill cutoff.
