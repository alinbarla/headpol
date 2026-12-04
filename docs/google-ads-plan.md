# Google Ads plan: high-conversion Search campaign

Account: **Stralkastarpolering.se, 186-123-3590** (reactivated 2026-12-04, logged in as
teo@stralkastarpolering.se). The new account 526-863-6896 is left in "Setup in progress"
and is not used.

Legend: `[x]` done · `[ ]` to do · `[!]` needs the owner

---

## 0. Account audit (read 2026-12-04)

| Area | What is there | Problem |
|---|---|---|
| Status | Active again, Mastercard ••6924 + 1 more on file, balance −1,018 kr | — |
| Campaigns | 1 × Performance Max "Kristallklara Strålkastare", **Enabled + Eligible**, 50 kr/day, Maximize conversions, 25 km around Stockholm, Swedish, started 2026-08-25 | Lifetime 1,010 kr, 33,888 impr, 680 clicks, **0 conversions**. Will start spending again now that the account is active |
| Conversion actions | Purchase (website, primary, account default, **Misconfigured: no tag pings**); Calls from ads; Business profile tracked call / call / directions; Local actions directions / other engagements | Only "Purchase" is a website action, and nothing fires it |
| Google tag | Account tag **AW-18407352152** ("URGENT", no pings) | The site loads **AW-18409115873**, a tag from a different account, so every call conversion went elsewhere |
| GTM | Site loads GTM-5R4PWQ2N | Container returns **404**, never published |
| Site booking | `/bokningsbekraftelse?booking=<id>` shows the confirmed booking (amount, reference, email, phone) | **No conversion fires** on booking |
| Assets | On the PMax campaign: logo, business name, call 076-344 11 68, 6 sitelinks (Book now!, Kontakt, Priser, Fördelar, Boka nu!, Frågor) | Campaign-level only, not reusable by a new campaign |
| Linked | Google Business Profile (1). GA4, Search Console and YouTube not linked | — |
| Policy | No account issues | — |

**Conclusion:** the old account learned nothing (0 conversions), because the site never sent
data to it. Fix tracking first, then run Search on high-intent keywords.

Prices used in ads (from `lib/products.ts`): Polering **899 kr/par** (ord. 1,499), PPF 1,899 kr,
paket 2,599 kr, 12 månaders garanti, mobil service i Stockholms län.

---

## 1. Stop the waste
- [!] **Pause the PMax campaign "Kristallklara Strålkastare".** Blocked for Claude by the
      permission check, so the owner does it: Campaigns → green dot → Pause.

## 2. Conversion tracking (Google Ads)
- [ ] 2.1 Get the label of the existing **Purchase** action (ctId 7733540846) and rename it
      "Bokning (webb)". It stays primary, value from the booking, count every.
- [ ] 2.2 Create **"Samtal från webbplats"**: calls to the phone number on the website
      (Google forwarding number), count one, call length ≥ 60 s, primary.
- [ ] 2.3 Create **"Klick på telefonnummer"**: website, manual event, count one, **secondary**.
- [ ] 2.4 Set the Business Profile / local actions (directions, other engagements) to
      **secondary**, so they don't count as leads in bidding.
- [ ] 2.5 Turn on enhanced conversions for web (Google tag).

## 3. Site (repo `alinbarla/headpol`, push to master)
- [ ] 3.1 `GoogleAdsCallTracking.tsx`: AW-18409115873 → **AW-18407352152** with the new
      labels (phone_conversion_number + click-to-call).
- [ ] 3.2 New `BookingConversion` client component on `/bokningsbekraftelse`: fires the
      "Bokning (webb)" conversion once per booking (value in SEK, transaction_id = booking
      reference, enhanced conversions user_data = email + phone).
- [ ] 3.3 Typecheck, lint, build; push; verify live that gtag loads AW-18407352152.

## 4. Search campaign (built **paused**)
- [ ] 4.1 Campaign `Sök | Strålkastarpolering | Stockholm`: Search network only (no partners,
      no Display), Stockholms län "Presence", Swedish + English, goals = Bokning + calls,
      Maximize clicks with max CPC 20 kr, placeholder budget 100 kr/day, **paused**.
- [ ] 4.2 Ad groups + keywords (phrase + exact) and one RSA each:

| Ad group | Keywords | Final URL |
|---|---|---|
| Besiktning | strålkastare besiktning · anmärkning strålkastare · grumliga strålkastare besiktning · matta strålkastare besiktning · strålkastare underkänd besiktning | /stralkastare-besiktning |
| Polering | strålkastarpolering · polera strålkastare · polering strålkastare · strålkastarpolering stockholm · renovera strålkastare · strålkastarrenovering | /stralkastarpolering |
| Problem | gula strålkastare · gulnade strålkastare · matta strålkastare · grumliga strålkastare · suddiga strålkastare | /gula-stralkastare |
| Pris | strålkastarpolering pris · polera strålkastare pris · vad kostar strålkastarpolering · renovera strålkastare pris | /priser |
| Byta vs renovera | byta strålkastare pris · ny strålkastare pris · byta strålkastarglas | /byta-stralkastare-pris |
| Område | strålkastarpolering + solna · nacka · täby · huddinge · södertälje · sollentuna · järfälla · lidingö · haninge · tyresö | /stralkastarpolering-<ort> |

- [ ] 4.3 Campaign negatives: gör det själv, diy, kit, tandkräm, biltema, jula, clas ohlson,
      mekonomen, köpa, polermedel, polish, jobb, lediga jobb, utbildning, kurs, begagnad,
      glödlampa, lampa, xenon, led, h7, h4, gratis, youtube, video.
- [ ] 4.4 Assets: call 076-344 11 68 · sitelinks Priser / Före och efter / Besiktning /
      Vanliga frågor · callouts Vi kommer till dig / 12 mån garanti / UV-skydd ingår /
      Fast pris · price asset · location (Business Profile) · images.
- [ ] 4.5 Ad schedule all days 06–22.

## 5. Audit and hand-over
- [ ] 5.1 Independent audit agent in Chrome reviews the campaign against this plan.
- [ ] 5.2 Fix what the audit finds.
- [!] 5.3 Owner confirms the daily budget → enable.

## 6. After launch (weekly)
Search terms → negatives · pause keywords with spend > 2× target CPA and 0 conversions ·
after 15–30 conversions switch to Maximize conversions → tCPA · import completed jobs
from admin as offline conversions.
