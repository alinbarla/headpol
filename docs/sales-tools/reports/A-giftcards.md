# Agent A: gift card engine and admin

Status: **done**. `npx tsc --noEmit --incremental false` passes for the whole project, and eslint reports 0 errors on my files. The only warnings are 4 old unused-variable warnings in code I didn't write. No build, no dev server, no database access, no commits.

**Apply migration `202612080001_sales_tools.sql` before this is deployed.** `BOOKING_COLUMNS` now selects `bookings.discount_ore`, so every admin booking query fails until the column exists.

## Done (mapped to the acceptance checks)

**2. Migration valid, idempotent, service-role only; a rolled-back self-test passes.**
- `docs/sales-tools/selftest-giftcards.sql` runs as one `begin; do $$ … $$; rollback;` block. The lead runs it after migrating; it printed nothing yet because I had no database access. It checks:
  - anon and authenticated have no select/insert/update/delete on `gift_cards` or `gift_card_redemptions`, and RLS is on for both;
  - the code format check (refuses `SP-TEST-0000`);
  - the balance stays between 0 and the value;
  - one open reservation per card, and one code per booking;
  - a reservation can be spent only once, and a stale balance update is refused;
  - a released reservation can be reserved again;
  - one giveaway card per booking, and one reward per used card;
  - the value and message limits;
  - `discount_ore` defaults to 0 and is never negative;
  - deleting a booking frees its reservation.
- It uses two throw-away bookings on 2099-01-05 at 03:00 and 04:00.
- I checked it by hand against the migrations. Every "valid" test code matches the database regex `^SP-[A-Z2-9]{4}-[A-Z2-9]{4}$`, so each refused insert is refused by the constraint it is testing. The bookings insert uses only allowed `source`, `payment_status`, `service_id` and `status` values.
- The only trigger on `bookings` in the migrations is `bookings_set_updated_at`. Check for newer triggers or webhooks before running the test against production.

**3. Completed twice gives one giveaway and one email; a failed email keeps the status and shows Resend.**
- `handleBookingCompleted` first re-reads the booking and stops unless it is still `completed`.
- The giveaway is created against the unique index `gift_cards_one_giveaway_per_booking`; a duplicate returns the existing card.
- Only the call that flips the card `pending → active` (a conditional update) sends the email.
- Every step catches its own errors.
- A mail failure is stored in `email_error`, cut to 500 characters, and never thrown.
- The admin shows "Email failed: …" with **Resend** on the Gift cards page and on the booking.

**4. Codes are safe to use.**
- A card cannot be used twice: the reservation flips `reserved → redeemed` with a conditional update, and only the winner lowers the balance. The balance update compares against the old balance (the `.eq` filter) and is floored at 0, and the database check refuses anything below 0.
- A card cannot be reserved on two open bookings (unique partial index).
- Giveaway cards refuse:
  - the giver, matched on normalised email **or** phone (`070-…`, `+46 70…` and `0046…` all match);
  - returning customers (any earlier Completed booking with the same email or phone, not counting the current booking).
- Cancel, no-show and expired release the card through `onBookingStatusChanged`.
- Releasing puts the booking back to full price (`price_ore += discount`, `discount_ore = 0`), and only the call that actually flipped the row does this. A booking moved back from no-show to To do therefore never keeps a discount that has no card behind it.

**5. `price_ore` = product price − discount; Payments and CSV agree.**
- `reserveCode` is the only gift-card code that writes `price_ore` and `discount_ore`. It uses a conditional update on (`price_ore`, `discount_ore = 0`).
- Adding a paid card to a job raises `price_ore`. Cancelling that card while it is still pending lowers it again.
- Payments shows "gift card −X" under the amount, plus a "Taken off by gift cards" stat. The stat counts each booking once, even when it has several paid payments.
- The CSV amount is the payment amount (the amount collected), so it already matches. The discount columns are files I don't own: see Requests.

**6. The giver's reward fires only on the friend's Completed job, at most once per used card, capped per year.**
- It runs only inside `handleBookingCompleted`, after the reservation is spent.
- Unique index `gift_cards_one_reward_per_parent`.
- `rewardDecision` refuses:
  - when rewards are off;
  - when the used card is itself a reward card;
  - when the person using the card is its giver or buyer (email or phone);
  - when the giver is at the cap: 5 rewards per giver in 365 days (a setting), counted by email or phone and not counting cancelled cards.
- No backfill: cards are only created by status changes made after this code ships.

**7. PDF and email.**
- PDF (pdf-lib + qrcode, pure JS):
  - one 680×429 pt landscape page (85.6:54), #111 background, #fff326 accent, faint headlight beams;
  - the wordmark, "PRESENTKORT", a subtitle per kind, the value in large type, the code in a yellow box, "GILTIGT T.O.M." with the date, how to use it (site + 076-344 11 68), and a footnote per kind;
  - the recipient and a wrapped message (paid cards), or "Från: <first name>" (giveaway cards);
  - a QR code to `${SITE_URL}/presentkort?kod=<CODE>`, drawn dark on white with a quiet zone.
- **åäö shown to work:** I opened the sample PDFs with the Read tool. Their text layer shows "STRÅLKASTARPOLERING", "Strålkastarpolering", "Märta Åkesson" and "Åäö ÅÄÖ é ü".
- Customer text the standard fonts can't draw is folded to the base letter where possible (Ł → L) or dropped (emoji, CJK). A long hostile string is tested in `check-giftcard-rules.ts` and does not throw.
- Email: Swedish subject, HTML (table layout, dark card block, "Boka med koden" button) and a plain-text part. The PDF is attached as `presentkort-SP-XXXX-XXXX.pdf`.
  - Giveaway: "Ge 200 kr, få 200 kr", only when rewards are on.
  - Paid: tells the buyer a Tack-kort comes when the card is used.
  - Reward: pitches PPF-skydd, the family's other car, or giving it on.
- Samples:
  - PDFs: `docs/sales-tools/sample-giftcard.pdf` (giveaway), `sample-giftcard-paid.pdf` (recipient, message, emoji and Ł), `sample-giftcard-paid-balance.pdf` (partly used) and `sample-giftcard-reward.pdf`;
  - emails: `docs/sales-tools/samples/email-{giveaway,paid,reward}.{html,txt}`. The paid HTML was checked in the browser pane.

**Admin (English)**
- **`/gift-cards`**
  - Stats: website requests waiting, active cards, value still to be used.
  - Filters by status (All, Website requests, Pending, Active, Used, Expired, Cancelled) and by kind, plus a search by code, email or name.
  - Each card shows its buyer, valid-until date, where it came from (with a link to the booking), the reward's parent, the email state or error, its redemptions (with booking links and amounts) and the thank-you card it earned.
  - Buttons: Issue & send (with a confirm), Resend, PDF download, Cancel card (with a confirm).
  - "Sell a gift card" form: value in kr, buyer name/email/phone, optional recipient, message and internal note, and "Issue and send now" or "Pending until paid".
- **Booking detail**
  - "To collect", "Gift card −X (code)" and "Incl. gift cards bought +X".
  - A Gift cards panel:
    - the code on the booking (reserved or used), with **Remove code**;
    - **Apply** a code, for phone bookings;
    - the cards this job issued (paid add-ons, the giveaway, a reward it earned), each with the same buttons;
    - **Add gift card to this job** (value, recipient, message). If the job is already Completed, the card is issued at once.
  - The Payment card notes when a gift card already took money off.
- **Settings → Gift cards** edits `gift_card_settings` in kr and days, with switches for the giveaway and the reward.
- **Payments** shows the discount under each amount.
- Every action calls `requireAdmin()` and `logAdminAction` (`giftcard.create/issue/resend/cancel/add_to_booking/apply/remove/pdf`, `settings.gift_cards`).

**Reschedule:** `rescheduleBooking` updates the same row, so the reservation and its discount follow the booking with nothing extra; I added a comment saying so. `moveBookingReservation(from, to)` is exported for any flow that replaces a booking with a new row.

**Delete:** before deleting bookings, `deleteBookingsByIds` cancels their pending add-on cards. Otherwise `on delete set null` would leave an unpaid card with nothing tied to it. Their reservations are deleted along with the bookings.

## Files changed

New:
- `lib/giftcards/types.ts`: row types, column lists, limits.
- `lib/giftcards/code.ts`: code generator and normaliser (pure).
- `lib/giftcards/rules.ts`: rule decisions, phone/email normalising, visitor messages (pure).
- `lib/giftcards/pdf.ts`: `renderGiftCardPdf` (pure; relative imports, no server-only).
- `lib/giftcards/email.ts`: `buildGiftCardEmail` (pure).
- `lib/giftcards/engine.ts`: the server engine (public API below).
- `lib/giftcards/admin.ts`: admin reads.
- `app/admin/gift-cards/page.tsx`, `app/admin/gift-cards/actions.ts`
- `components/admin/giftcards/{CreateGiftCardForm,GiftCardActions,BookingGiftCardPanel,GiftCardSettingsCard}.tsx`
- `app/api/admin/gift-cards/[id]/pdf/route.ts`: authenticated PDF download, active and used cards only.
- `docs/sales-tools/render-samples.ts`, `check-giftcard-rules.ts`, `selftest-giftcards.sql`, the sample PDFs and `samples/email-*`.

Changed:
- `lib/giftcards/lifecycle.ts`: `handleBookingCompleted` and `releaseBookingReservation` implemented.
- `lib/supabase/server.ts`: `discount_ore` added to `BookingRecord`.
- `lib/admin/data.ts`: `discount_ore` added to `BOOKING_COLUMNS`; the payments ledger now selects the booking's `price_ore` and `discount_ore`.
- `app/admin/actions.ts`: cancel pending cards before a delete; reschedule comment.
- `app/admin/bookings/[id]/page.tsx`, `components/admin/BookingActions.tsx`, `app/admin/payments/page.tsx`, `app/admin/settings/page.tsx`, `app/admin/settings/actions.ts`
- `package.json` / `package-lock.json`: `pdf-lib ^1.17.1`, `qrcode ^1.5.4`, and the dev dependency `@types/qrcode ^1.5.6`.

`lib/giftcards/settings.ts` and `lib/admin/csv.ts` are unchanged.

## Public API for agent B

Import from `@/lib/giftcards/engine` (server only). Codes may be typed loosely ("sp abcd 2345" works). Nothing throws; every function returns a result.

```ts
checkCodeForBooking(input: {
  code: string; email?: string | null; phone?: string | null;
  priceOre: number;               // product price
  excludeBookingId?: string | null;
}): Promise<
  | { ok: true; card: GiftCardRecord; summary: GiftCardSummary; discountOre: number }
  | { ok: false; reason: CodeRefusal; message: string }>
// GiftCardSummary = { code, kind, balanceOre, expiresAt }   (safe for the browser)

reserveCode(input: {
  code: string; bookingId: string;   // booking already inserted
  email?: string | null; phone?: string | null; priceOre: number;
}): Promise<
  | { ok: true; card; summary; discountOre: number; redemptionId: string }
  | { ok: false; reason: CodeRefusal; message: string }>

createGiftCard(input: {
  kind: "paid" | "giveaway" | "reward";
  createdBy: "request" | "admin" | "system";
  valueOre: number;                 // paid: 10_000–2_000_000 (100–20 000 kr)
  ownerName?; ownerEmail?; ownerPhone?; recipientName?; message?;  // message ≤ 300
  note?; sourceBookingId?; parentCardId?;
}): Promise<{ ok: true; card: GiftCardRecord; existing: boolean } | { ok: false; error: string }>

releaseReservationForBooking(bookingId): Promise<boolean>   // also releaseBookingReservation in lifecycle.ts
moveBookingReservation(fromBookingId, toBookingId)
issueGiftCard(id), resendGiftCard(id), cancelGiftCard(id), renderGiftCardPdfForCard(card)
```

`CodeRefusal` values: `format`, `not_found`, `not_active`, `expired`, `used`, `not_first_time`, `own_card`, `reserved`, `nothing_to_discount`, `already_applied`, `error`.

Show visitors **only `message`**. Log `reason` but never send it to the browser. All reasons except `format` and `error` share one Swedish sentence, so the reply leaks nothing:
- `format`: "Koden ska se ut så här: SP-XXXX-XXXX."
- `error`: "Vi kunde inte kontrollera koden just nu…"

How B should use it:
1. **Booking with a code (`app/api/bookings/route.ts`):**
   - Optionally call `checkCodeForBooking` before inserting, to refuse early.
   - Insert the booking at the **full product price**.
   - Then call `reserveCode({ code, bookingId, email, phone, priceOre: product price })`. It lowers `price_ore` and sets `discount_ore` itself, so **B must not write either column**.
   - If reserve fails (rare race), the booking stays at full price. Show `message` or keep the booking and tell the visitor the code wasn't applied.
   - Use the returned `discountOre` in the confirmation email.
2. **Rate limit:** the engine doesn't rate-limit. The public code-check endpoint and the reserve path must be limited per IP, with a hidden honeypot field. Return only `{ ok, discountOre, message }`.
3. **Request form (/presentkort):** call `createGiftCard({ kind: "paid", createdBy: "request", valueOre, ownerName, ownerEmail, ownerPhone, recipientName, message })`. The card stays `pending`, shows in admin under "Website requests", and Teo presses Issue & send after payment. Notifying Teo (push or email) is B's job.
4. **Hold expiry:** the bulk sweep in `app/api/bookings/route.ts` sets `expired` without the lifecycle hook. For swept rows, call `releaseReservationForBooking(id)`, or `onBookingStatusChanged(id, prev, "expired")`. Today web bookings are inserted as `confirmed` with no hold, so this mostly matters for old checkout rows.
5. The QR code and the email button point to `/presentkort?kod=<CODE>`. That page should prefill the code into booking.
6. The sample code `SP-DEMO-2345` contains an "O", which the alphabet excludes. It passes the database format check but `normalizeGiftCardCode` refuses it, so it can never match a real card.

## How verified

- `npx tsc --noEmit --incremental false`: clean for the whole project, with the other agents' files as they stood at the time.
- `npx eslint` on all my files: 0 errors (4 warnings, all in code I didn't write).
- `npx jiti docs/sales-tools/check-giftcard-rules.ts`: 12 checks pass:
  - code format and alphabet, and normalising typed codes;
  - phone and email matching;
  - discount = min(balance, price);
  - refusing used, pending, cancelled and expired cards, and cards reserved elsewhere;
  - giveaway giver and returning-customer refusals;
  - uniform visitor messages;
  - balance never below 0;
  - every reward-decision branch (cap, self-use, reward card, disabled);
  - a hostile PDF string;
  - email HTML escaping and the plain-text part.
- `npx jiti docs/sales-tools/render-samples.ts` writes the PDFs and emails. I opened them with Read (text layer and rendered page) and the paid email in the browser pane.
- The database-level self-test SQL is written but **not run** (no database access by rule).

## Known gaps / risks

- **No transaction across steps.** The order is redeem flip, then balance compare-and-swap. If the process dies between them, the redemption is `redeemed` but the balance hasn't dropped. The card would then show more value than it has. It is logged, and a retry doesn't double-spend. Fix: see Requests (SQL function).
- If a card expires between reservation and completion, it is still honoured (it was valid when booked). That is intended.
- Giveaway cards are only created when the booking has an email (otherwise there is nobody to send to). Reward cards are created even without a giver email: they show "No email address… Download the PDF" so Teo can hand them over.
- A reward refused because of the cap can be granted later if the same job is marked Completed again after the cap has room. The unique index still allows at most one per used card.
- A paid add-on card on a booking that is later cancelled stays `pending` (not cancelled automatically). Teo can cancel it on the booking. The booking's amount includes it.
- The admin's "Apply" code on a phone booking uses the booking's current `price_ore` as the base. If a paid add-on card was already added to that job, the code can also cover the add-on's value.
- The PDF uses the standard Helvetica and Courier fonts (WinAnsi). Names in non-Latin scripts lose those characters on the PDF; the email keeps them.
- The accountant export's VAT line now includes gift card sales that were added to a job, and jobs that a gift card partly paid for. How a card is taxed depends on whether it is a single-purpose voucher (taxed when sold) or a multi-purpose one (taxed when used). **The owner and the accountant must confirm the classification and how to book these.**
- **Status changes that skip the hook.** Only `setBookingStatusAction` and `cancelBookingAction` (`app/admin/actions.ts`) call `onBookingStatusChanged`. These paths set `expired` directly and never release a reservation:
  - `expireLapsedHold` and `sweepExpiredHolds` in `app/api/bookings/route.ts`;
  - `expireLapsedHold` in `app/api/smootherly/bookings/route.ts`.

  All three only touch `pending` + `awaiting_payment` rows with a lapsed hold. A code reserved on such a row would stay reserved, and the booking would keep its discount. Today web bookings don't use holds, so it is unlikely, but see Requests. I found no other code that sets completed, cancelled, no_show or expired (a grep of `app/` and `lib/`). Recording a payment doesn't change the status.

## Requests for the lead

1. **Migrate before deploy**, then run `docs/sales-tools/selftest-giftcards.sql`. It rolls itself back.
2. CSV columns in files I don't own:
   - `app/api/admin/export/route.ts`: add `discount_ore` (and `price_ore`) from `payment.booking`. `listPayments` already selects them.
   - `app/admin/bookings/page.tsx`, `app/admin/calendar/page.tsx` and `app/admin/page.tsx`: add `discount_ore: booking.discount_ore` to their `CsvDownloadButton` rows. `BOOKING_COLUMNS` already includes it.
3. Expired-hold sweeps (agent B or the lead owns these files). In `app/api/bookings/route.ts` (both functions) and `app/api/smootherly/bookings/route.ts`, add `.select("id")` and call `releaseReservationForBooking(id)` for every row returned. Run it in `after()` so it doesn't slow the request.
4. Optional hardening: a SQL function `spend_gift_card_redemption(booking_id)` that flips the redemption and lowers the balance in one transaction. `spendBookingReservation` would then call it through `.rpc`.
5. Note: `revalidatePath("/admin/gift-cards")` is not needed, because the page is `force-dynamic`. Cards created by the `after()` hook appear on the next page load, not in the same response.
