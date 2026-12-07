# Agent B: website side of gift cards

Status: **done**. `npx tsc --noEmit --incremental false` passes for the whole project. eslint on my files: 0 errors, 1 old warning (`BookingPicker.tsx` useEffect missing `t`, there before me). No build, no dev server, no database access, no records created, no commits.

**Apply migration `202612080001_sales_tools.sql` before deploying.** `lib/bookingConfirmation.ts` now selects `bookings.discount_ore`, so the confirmation page shows "not found" until the column exists (same dependency as A's admin queries).

## Done (mapped to the acceptance checks)

**3 (website parts). The giveaway email lands somewhere that works.**
- A's giveaway/paid email ("Boka med koden" button and text link) and the PDF's QR code both point to `/presentkort?kod=SP-XXXX-XXXX` (`lib/giftcards/email.ts`, `lib/giftcards/pdf.ts`). That page's code box reads `kod` once on load, strips it from the URL, checks the code and shows the price on polering with the old price struck through; "Boka med koden" carries the code into the booking form via sessionStorage. The booking form also reads `?kod=` directly, so a link straight to a booking page works too.
- The owner push for a website request opens `/gift-cards?status=requests`, which is A's "Website requests" filter.

**4. Codes are safe to use (booking flow).**
- Cancel/no-show release is A's. On my side, expired holds release their reservation everywhere a hold expires: `expireLapsedHold` and `sweepExpiredHolds` in `app/api/bookings/route.ts`, and `expireLapsedHold` in `app/api/smootherly/bookings/route.ts`. Release runs in `after()` via `releaseReservationForBooking`, each id with `Promise.allSettled`, so one failure never blocks the sweep or the response.
- The availability GET's sweep was already fire-and-forget (`void`); it now runs in `after()` so it isn't cut off when the response ends. Availability itself already ignores holds past `hold_expires_at`, so a lapsed slot shows as free on the same request.
- The booking route never trusts the client price. It runs `checkCodeForBooking` with the visitor's email and phone **before** inserting, so a refused code (used, expired, giveaway for the giver or a returning customer) returns `422 {error:"GIFT_CODE", message}` and nothing is stored; the visitor fixes or removes the code and books again.
- After the insert it calls A's `reserveCode` (the only writer of `price_ore`/`discount_ore`). If that loses a race, the booking stays at full price, the confirmation URL gets `&presentkort=ej`, the page and the customer email say the code was not applied, and the owner email says why (English reason label from `REFUSAL_LABELS_EN`).
- One code per booking: the form sends one `giftCode`, only when it was checked OK for the chosen service. Changing service re-checks the code.

**5. `price_ore` = product price − discount.**
- Insert uses the product price from `getProduct(serviceId)`; `reserveCode` lowers it. Amount shown to the customer = `priceOre − discountOre`. The confirmation page reads `price_ore` and `discount_ore` from the booking and shows the regular price struck through, the gift card line (`SP-XXXX-XXXX · −200 kr`) and "Att betala efter jobbet". Both emails show the same three numbers. Payments/CSV are A's and read the same columns.
- With a gift card the confirmation page leaves out the VAT figure (VAT classification of gift cards is still open, see A's report).

**8. Code check endpoint is rate-limited and leaks nothing.**
- `POST /api/giftcards/check`: same-origin only, zod body (code ≤ 40 chars, `serviceId`, honeypot), body size cap, 10 checks per 10 min per IP. Returns only `{ok, discountOre, message}` with `no-store`. A honeypot hit gets the same refusal as a bad code.
- It does **not** take email or phone, so it can't be used to test whether someone is a customer. Giveaway "giver / returning customer" rules are enforced at booking time.
- The booking route's pre-check counts against the same gate (429 with a Swedish message).
- `POST /api/giftcards/request`: same-origin, zod, 3 per hour per IP plus a global cap of 20 request-cards per hour (`busy`), honeypot, field-level error codes only, free text de-linked and stripped of control characters.
- Rate limit storage: in-memory first, then the existing `chat_hits` table (kind `gc_check` / `gc_request`, ip_hash prefixed `gc:` so chat counts are unaffected; the chat cron already prunes it after 2 days). DB errors fall back to the in-memory limit.

**12. Swedish visitor copy, terms + privacy updated.**
- Booking form: "Har du ett presentkort?" opens a code field (SP-XXXX-XXXX, auto-formatted), "Använd" checks it, the price shows the new amount with the old struck through, "Ta bort koden". `?kod=` on any booking link prefills it (kept in sessionStorage `sp-giftcode`, stripped from the URL). Code inputs carry `data-no-track` so the heatmap never captures them.
- New page `/presentkort` (Swedish, static, `revalidate = 3600`): what a gift card is, three ways to get one, "Ge 200 kr, få 200 kr" from `getGiftCardSettings()` (hidden when giveaway/reward is off), how to use, validity per kind, "Har du fått ett presentkort?" code box with "Boka med koden", the order form, FAQ, CTA. Own metadata, canonical, WebPage + BreadcrumbList + FAQPage JSON-LD. Linked from header, footer, sitemap and the prices hub.
- Order form: preset amounts from the product list plus own amount (100–20 000 kr), name, email, phone, optional recipient and greeting (≤ 300). Creates a `paid` card with `createdBy:"request"` (status pending until Teo marks it paid in admin). After the response: push + English owner email, and a Swedish receipt to the buyer with no time promise and none of the visitor's free text.
- Terms (`/villkor`, sv + en): new Gift cards section built from the settings (format, validity per kind, remaining balance, one code per booking, reserve/release on cancel, giveaway rules, thank-you card rules and yearly cap, payment by Swish or cash, no cash refund except where the law requires, resend).
- Privacy (`/integritetspolicy`, sv + en): callback data, gift card data, purposes and legal bases, the salted IP hash, reworded "no marketing" paragraph (booking, gift card and at most one personal follow-up email), Gmail use, retention (callbacks 12 months, gift cards while valid then per the Bookkeeping Act, hashes 2 days), and browser keys `sp-chat-opened` (localStorage), `sp-chat-teaser` and `sp-giftcode` (sessionStorage).

## Files changed

New:
- `app/[locale]/presentkort/page.tsx`
- `app/api/giftcards/_lib/guard.ts`
- `app/api/giftcards/check/route.ts`
- `app/api/giftcards/request/route.ts`
- `components/booking/giftCode.ts`
- `components/booking/GiftCodeField.tsx`
- `components/booking/GiftCardCodeBox.tsx`
- `components/booking/GiftCardRequestForm.tsx`

Changed:
- `app/api/bookings/route.ts`
- `app/api/smootherly/bookings/route.ts` (expired-hold release only)
- `components/booking/BookingPicker.tsx`
- `components/booking/BookingConfirmationView.tsx`
- `app/[locale]/bokningsbekraftelse/page.tsx` (passes the `presentkort=ej` flag to the view)
- `lib/bookingConfirmation.ts`
- `lib/bookingNotify.ts` (confirmation emails only)
- `messages/sv.json`, `messages/en.json` (`nav.giftCards`, `booking.gift*`, `bookingConfirmation.gift*`)
- `app/[locale]/villkor/page.tsx`
- `app/[locale]/integritetspolicy/page.tsx`
- `components/layout/SiteHeader.tsx`, `components/layout/Footer.tsx`, `app/sitemap.ts`, `lib/content/hubs.ts` (links to `/presentkort`)

## How verified

- `npx tsc --noEmit --incremental false`: clean, whole project.
- `npx eslint` on every file above: 0 errors, 1 old warning.
- A node script checked that every `t("…")` key I use exists in both `sv.json` and `en.json`; one unused key (`giftNetwork`) removed.
- Loaded and applied ecc:security-review, seo-pro and ux-writing after the build:
  - security-review on `guard.ts`, both gift card routes and the gift path in the booking route: input validated with zod and size caps, same-origin check, honeypots, Supabase query builder only (no raw SQL), uniform visitor messages (`CODE_MESSAGES.uniform` for every refusal except format and error), reasons only in server logs, no stack traces returned, owner email escaped and de-linked. No changes needed.
  - seo-pro on `/presentkort`: title 47 characters with the primary phrase first, description ~140, canonical and hreflang sv-only via `buildPageMetadata`, FAQPage built from the same array as the visible FAQ (same convention as `lib/structuredData.ts`), linked from header, footer, prices hub and sitemap. Fixed: `generateStaticParams` now returns only `sv` like the cluster pages (it prerendered a 404 for `en`).
  - ux-writing on the Swedish microcopy: one change, the order form's network error now says what failed and gives the phone number.
- Read through by hand: refusal paths in the booking route (422 / 429 / 503 before insert, nothing stored), the race path after insert, release in all three expiry paths, and that no endpoint returns card details beyond the discount.
- Not checked in a browser or against a database (no dev server, no `.env.local`, by the rules).

## Known gaps / risks

- Confirmation page breaks until the migration runs (selects `discount_ore`).
- Rate limiting reuses `chat_hits` rather than its own table; the in-memory fallback is per instance.
- Privacy text corrected after checking C's code: callback rows keep their IP hash for the 12 months the callback is kept (C's cron prunes them), so the "2 days" line now covers only code checks and the gift card form.
- Settings changes show on `/presentkort` within an hour, and on terms/privacy at the next ISR refresh (layout revalidates daily).
- The giveaway "giver / returning customer" refusal is only shown at booking (the check endpoint has no contact data by design). Someone holding a valid giveaway code could learn from the booking refusal that an email/phone is a past customer; this is rate-limited and needs a real code.
- A `?kod=` link can reach analytics/GTM page-view URLs before the client strips it.
- Owner booking email: the gift lines are Swedish to match the existing Swedish owner email; only the refusal reason is English.
- No job deletes old gift cards yet; the privacy text ties retention to the Bookkeeping Act.
- VAT on gift cards undecided, so no VAT figure is shown when a card is applied.
- The header now has 6 items; check it at narrow desktop widths.
- I edited five files outside the strict list (`bokningsbekraftelse/page.tsx`, header, footer, sitemap, hubs) because the brief asked for the confirmation flag and the nav/sitemap/prices links.
- Dates: terms/privacy "updated", the page's `datePublished` and the sitemap `lastModified` say 2026-12-08, the date of PLAN.md and the migration. Change them if deploy is later.
- The order form sends a Swedish receipt to whatever email is typed. It holds no visitor text and is capped at 3/hour/IP and 20/hour overall, but it can still reach a stranger.

## Requests for the lead

1. Apply the migration before deploying.
2. In the browser: `/presentkort` (desktop + mobile), booking with a valid, an invalid and a `?kod=` code, service change with a code applied, confirmation page with a code and with `&presentkort=ej`, and the header at ~1024 px.
3. Consider a dedicated rate-limit table or RPC instead of `chat_hits`.
4. Add `/presentkort` to `app/llms.txt` / `lib/llmsTxt.ts` (not my file).
5. A retention/deletion job for expired gift cards, and the accountant's VAT decision.
6. Optional: make the owner booking email fully English.
7. C's optional request 3 (`<PageCallbackButton />` on the home page) is outside my files and not done.
