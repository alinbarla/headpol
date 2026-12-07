# Round 2, agent C: Booking (PPF add-on, free times, slot deal)

Status: done. Nothing committed, nothing applied, no dev server, no `next build`.

## Files

Created
- `lib/slotDeals/rule.ts` pure rule, settings type/defaults/parser, no imports.
- `lib/slotDeals/rule.test.ts` `node --test` table test (48 cases).
- `lib/slotDeals/settings.ts` server-only: `getSlotDealSettings`, `saveSlotDealSettings` (key `slot_deal_settings`), `getSlotDiscounts(bookingIds)` (fail-soft reader of `bookings.slot_discount_ore`).
- `supabase/migrations/202612080103_slot_deals.sql` (not applied).
- `components/booking/salesCopy.ts` Swedish/English visitor copy and kr helper (all numbers passed in).
- `components/booking/PpfAddOn.tsx`, `components/booking/FreeTimesStrip.tsx`.
- `components/admin/settings/SlotDealSettingsCard.tsx` and `components/admin/settings/slotDealActions.ts` (server action `updateSlotDealSettingsAction`).

Changed
- `components/booking/BookingPicker.tsx` add-on, strip, controlled calendar month, price box.
- `app/api/bookings/route.ts` GET returns `deal`; POST grants and stores the deal.
- `app/admin/bookings/[id]/page.tsx` "Slot deal" row. `app/admin/bookings/page.tsx` list badge and CSV column `slot_discount_ore` (last). `app/api/admin/export/route.ts` CSV column `slot_discount_ore` (last, existing columns unchanged).

Not changed: `app/[locale]/page.tsx`. The strip lives inside `BookingPicker` (default variant), so it shows on the home page and every page that renders the picker, with no extra request.

## How it works

PPF add-on. When the service is `polering` the picker shows a card: "Lägg till PPF-folie +1700 kr" and "Paketet Polering + PPF sparar 199 kr jämfört med att köpa båda var för sig." The +1700 is `PRODUCTS["polering-ppf"].priceOre - PRODUCTS.polering.priceOre`, the 199 is `COMBO_SAVINGS_ORE`. One click sets service `polering-ppf` (and `?service=` like the radio). The card then reads "PPF-folie tillagd" with "Ångra", which goes back to `polering`. Undo shows only when this card made the switch; picking the combo with the radio or a deep link shows no add-on card. Tracking: the picker had no `track()`, so it uses the same `dataLayer.push` pattern as `GiftCardRequestForm`: `ppf_add_on` (`action: add|undo`) and `free_time_pick` (`deal: bool`).

Lediga tider i veckan. `FreeTimesStrip` reuses the availability and booked slots the picker already fetched (no new request, no new endpoint). For today through today+7 it lists up to 2 free times per day (open hours minus taken slots minus past), one column per day, horizontally scrollable. Deal days carry "−100 kr" (amount from the server response). Clicking a chip sets date, time and the calendar month (so a date in next month shows), clears errors. Hidden while loading or when nothing is free. Not shown on the Smootherly form.

Slot deal, server.
- `slotDealAmountOre({date, now, hasActiveBooking, settings, priceOre?})` in `lib/slotDeals/rule.ts`: enabled, no active booking, `minDaysAhead <= days <= maxDaysAhead` where days is the difference of Stockholm calendar dates (date keys, not milliseconds). Optional `priceOre` caps the deal so a price can't go below 0.
- GET `/api/bookings`: loads settings in parallel with rules and returns `deal: { amountOre, dates }` computed with the same function from the non-lapsed booked slots. Left out on the error paths (where `slots` is `[]` and every day would look empty).
- POST `/api/bookings`: never reads anything deal-related from the client. After the existing daily-cap check it uses that day's active booking count; `priceOre = catalog - deal` (floored at 0); the insert stores `price_ore` and, only when the deal is above 0, `slot_discount_ore`. The gift card check and `reserveCode` get the after-deal price, so the engine (and its SQL `least(balance, p_max, booking.price_ore)`) reserves on what is left. Release/move give back only the card amount, so the deal stays. The response also carries `slotDiscountOre`.
- If the day's bookings could not be read (`dayBookingCount` now returns `null` on error, behaving as 0 for the cap check as before) no deal is granted.
- Reschedule is frozen. Checked read-only: `app/admin/actions.ts` (reschedule updates the same row: `booking_date`, `booking_time`, `reminder_sent_at` only), `app/admin/gift-cards/actions.ts`, `lib/bookingLifecycle.ts`, `lib/giftcards/*`, `components/admin/BookingActions.tsx`. The only writers of `price_ore` are: admin-created bookings (`app/admin/actions.ts`, insert, no deal), the Smootherly insert (its own price, no deal), and the gift card SQL functions, which change it by +/- the card amount and never touch `slot_discount_ore`. `move_gift_card_reservation` (the 'replace a booking with a new row' helper) has no caller outside `lib/giftcards/engine.ts` today; if a future flow replaces a booking row it must also copy `slot_discount_ore` to the new row.

Admin. Booking detail: "Slot deal −100 kr" under price, label "To collect" when a deal exists. Bookings list: small "Slot deal" note; list CSV has `slot_discount_ore`. Payments CSV export has `slot_discount_ore` as the last column. All read through `getSlotDiscounts`, which returns an empty map if the column doesn't exist yet.

Settings card: "Slot deal" (English): switch, discount in kr (10 to 1000), from/to days ahead (0 to 60), validation that the end is not before the start, `logAdminAction("settings.slot_deal")`.

## Checks

- `npx tsc --noEmit --incremental false`: no errors (whole repo, at the time of the run).
- `npx eslint` on all my files: no errors. One existing warning in `BookingPicker.tsx` (`react-hooks/exhaustive-deps` on the init effect, which carries an explicit comment about `t`; not touched).
- `node --test lib/slotDeals/rule.test.ts`:

```
✔ slotDealAmountOre: table (4.7001ms)
✔ slotDealAmountOre: settings (0.7223ms)
✔ parseSlotDealSettings (1.1232ms)
✔ date helpers (0.3065ms)
ℹ tests 48
ℹ suites 4
ℹ pass 48
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```
The table covers: same day, next day, day 2 (first), day 7 (last), day 8, past, booked day; 23:59:59 vs 00:00:00 on both the lower and upper edge; spring change (29 March 2026) with "now" at 00:30 CET and 00:30 CEST (UTC date a day behind) and windows crossing the 23 h day; autumn change (25 October 2026) at 00:30 CEST, 23:30 CET and 00:30 CET and windows crossing the 25 h day; New Year and leap day; settings (off, amount, window, min 0, price cap, malformed date, parser clamps).

Test import uses `./rule.ts` with `// @ts-expect-error TS5097`, same trick as `lib/reminders/schedule.test.ts`.

## Decisions

- Deal = amount from settings, capped at the service price. Stored in `slot_discount_ore`; `discount_ore` stays gift cards only.
- Strip is inside the picker (no extra fetch, appears wherever the picker does) rather than a separate home-page component.
- 2 times per day, 8 days (today to today+7), so the last day of the default window appears and today/tomorrow don't crowd out deal days.
- `slot_discount_ore` is only sent on insert when there is a deal, so a booking without a deal never depends on the column.
- Visitor copy lives in `components/booking/salesCopy.ts` (sv + en), because `messages/*.json` is not mine.
- Deal only counts a day as "empty" by active bookings (pending/confirmed, hold not lapsed), the same set the availability already uses.
- Client price box: deal first, then the gift card capped at what is left; display only.

## Requests for the lead

1. Apply `202612080103_slot_deals.sql` before deploying this code. Without the column a booking on a deal day fails on insert (the column is sent only when there is a deal).

2. Settings page wiring (`app/admin/settings/page.tsx`):
```tsx
import { SlotDealSettingsCard } from "@/components/admin/settings/SlotDealSettingsCard";
import { getSlotDealSettings } from "@/lib/slotDeals/settings";
// in the page's data loading:
const slotDealSettings = await getSlotDealSettings();
// next to <GiftCardSettingsCard ... />:
<SlotDealSettingsCard settings={slotDealSettings} />
```

3. Confirmation email (`lib/bookingNotify.ts`, agent D's file). The route currently passes `fullPriceOre: priceOre` which is the price after the deal, so with a gift card the email's "Ordinarie pris" would show the after-deal price. Suggested change:
   - `notifyBookingConfirmed` notice type: add `slotDiscountOre?: number;` and `catalogPriceOre?: number;`
   - After `const gift = ...`:
```ts
const deal = notice.slotDiscountOre && notice.slotDiscountOre > 0 ? notice.slotDiscountOre : 0;
const dealSv = deal > 0 ? `<p>Tidsrabatt: −${escapeHtml(formatOre(deal))} (ingår i priset ovan)</p>` : "";
const dealEn = deal > 0 ? `<p>Time discount: −${escapeHtml(formatOre(deal))} (included in the price above)</p>` : "";
```
   - Insert `${dealSv}` / `${dealEn}` right after `${priceSv}` / `${priceEn}` in the two bodies, and use `notice.catalogPriceOre ?? gift.fullPriceOre` for the struck-through "Ordinarie pris" when `deal > 0`.
   - In `app/api/bookings/route.ts` (mine, but it needs the type first) the two call sites then get `slotDiscountOre, catalogPriceOre` (the variables `slotDiscountOre` and `catalogPriceOre` already exist in the POST handler). Single line for the owner mail: `Tidsrabatt −100 kr` (same fields on `notifyOwnerBooking`). I left the call sites unchanged so tsc stays clean. Once the types exist, apply exactly this in `app/api/bookings/route.ts` (POST):
```ts
// notifyBookingConfirmed({ ... }) and notifyOwnerBooking({ ... }): add after `serviceId: product.id,`
slotDiscountOre,
catalogPriceOre,
```
and in both `giftCard` objects change `fullPriceOre: priceOre` to `fullPriceOre: catalogPriceOre` only if the email shows the deal as its own line (otherwise the struck-through price and the lines below it won't add up).

4. Confirmation page (`lib/bookingConfirmation.ts`, not mine). Add `slot_discount_ore` to its select and a `slotDiscountOre` field, then `BookingConfirmationView` (mine) can show "Tidsrabatt −100 kr" and strike the catalog price. Not derived by subtraction because `price_ore` also includes gift cards bought with the job.

5. Lumi knowledge (`lib/chat/knowledge.ts`). Numbers must come from the catalog and settings; suggested lines (build with `PRODUCTS`, `COMBO_SAVINGS_ORE`, `getSlotDealSettings()`):
```ts
`- PPF-tillval: när man väljer Polering i bokningen kan man med ett klick lägga till PPF-folie (${kr(PRODUCTS["polering-ppf"].priceOre - PRODUCTS.polering.priceOre)} extra, totalt ${kr(PRODUCTS["polering-ppf"].priceOre)}). Paketet Polering + PPF är ${kr(COMBO_SAVINGS_ORE)} billigare än att köpa båda var för sig. Hitta aldrig på andra priser.`,
deal.enabled
  ? `- Tidsrabatt: tider på dagar utan andra bokningar, tidigast ${deal.minDaysAhead} och senast ${deal.maxDaysAhead} dagar fram, ger ${kr(deal.amountOre)} rabatt. De visas som "−${kr(deal.amountOre)}" under "Lediga tider i veckan" i bokningen. Samma dag och i morgon gäller ordinarie pris. Rabatten dras av före ett eventuellt presentkort.`
  : ""
```
(`kr` there means the helper already in that file.)

## Known risks

- Two visitors booking the same empty day at the same moment can both get the deal (the check happens before the insert). Weekday cap is 2 bookings, so the worst case is one extra 100 kr.
- The picker shows the deal from the GET response; if another booking lands on that day before the visitor submits, the server withholds the deal and the visitor pays the price the confirmation shows (the slot/price UI is not refreshed until the next load).
- `today` in the picker is the browser's local date (existing behaviour); the deal days come from the server in Stockholm dates, so the strip's deal tag is always the server's view.
- `getSlotDealSettings` adds one `settings` read to each availability GET (in parallel with rules).
- The existing `react-hooks/exhaustive-deps` warning in `BookingPicker.tsx` remains.
- Until the confirmation email/page requests above are done, the customer sees the deal in the picker and in the stored price (email "Pris" is already the discounted amount) but not as its own line.
