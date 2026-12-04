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
- [x] 2.1 Existing **Purchase** action (ctId 7733540846) renamed **"Bokning (webb)"**, label
      `nfWqCO7v0eccENjOp8lE`. Primary, account default, value from the booking, count every,
      click window changed 1 week → **30 days**.
- [x] 2.2 Created **"Samtal från webbplats"** (label `bXv8CLOKgcUdENjOp8lE`): calls to
      076-344 11 68 shown on the site via Google forwarding number, count one, ≥ 60 s,
      value 400 kr, primary, 30 days.
- [x] 2.3 Created **"Klick på telefonnummer"** (label `2ETWCLaKgcUdENjOp8lE`): click on the
      number, count one, value 1 kr, **secondary**.
- [x] 2.4 Not needed: Business Profile / local actions are not in the account-level goals
      (only Purchases is). The Search campaign uses campaign goals Purchases + Phone call leads.
- [x] 2.5 Enhanced conversions were already on ("Recording Enhanced Conversions", customer
      data terms accepted). Also set the account **call conversion action = Calls from ads**
      (was "Not set yet").

## 3. Site (repo `alinbarla/headpol`, push to master)
- [x] 3.1 `GoogleAdsCallTracking.tsx`: AW-18409115873 → **AW-18407352152**, base config with
      enhanced conversions, forwarding-number config and click-to-call on the new labels.
- [x] 3.2 New `components/analytics/BookingConversion.tsx` on `/bokningsbekraftelse`: fires
      "Bokning (webb)" once per booking (value in SEK, transaction_id = booking id,
      user_data = email + E.164 phone), deduped in localStorage.
- [x] 3.3 tsc, eslint and `next build` pass; pushed as 0731183. Live check 2026-12-04: the
      page loads `gtag/js?id=AW-18407352152`, config + remarketing pings return 200,
      forwarding-number config `076-344 11 68` is in the HTML. (GTM-5R4PWQ2N still 404s:
      harmless, gtag no longer depends on it.)

## 4. Search campaign (built so it cannot spend)
Every keyword, headline, description and asset is in **`docs/google-ads-search-build.json`**;
that file is the spec, this section tracks progress.

Spend lock: start date **2027-01-04** and, after publishing, **Paused**. Nothing can spend
before the owner sets the real start date and budget (5.3).

- [x] 4.1 Campaign settings in the wizard: `Sök | Strålkastarpolering | Stockholm`, Google
      Search only (Search partners off, Display off), Stockholms län "Presence", goals
      Purchases (Bokning (webb)) + Phone call leads, Maximize clicks with max CPC 20 kr,
      ad schedule Mon–Sun 06–22, AI Max off, broad match off, budget 100 kr/day placeholder.
      Languages: nothing to set (the 2026 wizard has none; Google matches the searcher's
      language). *Checked on the live campaign settings after publishing. The wizard's
      Review page wrongly says "Text customization and Final URL expansion turned on" and
      hides the start date; the live settings say AI Max off and start 2027-01-04.*
- [x] 4.2 First ad group in the wizard (Polering): 7 keywords, RSA with 15 headlines,
      4 descriptions, paths polering/stockholm.
      *2026-12-04: I removed this draft ad group by mistake (the ⋮ menu only had "Remove")
      and rebuilt it the same day. Nothing was published.*
- [x] 4.3 Campaign assets in the wizard: call 076-344 11 68 · 6 sitelinks (Priser, Före och
      efter, Inför besiktning, Vanliga frågor, PPF-skyddsfilm → /ppf, Polering + PPF →
      /polering-ppf) · 6 callouts · price asset (Polering 899 / PPF-folie 1 899 /
      Polering + PPF 2 599) · 7 images · logo "S" · business name "Strålkastarpolering".
      Location asset not added: mobile service with no storefront address to show.
      *Live ad showed 42 assets; sitelink and price URLs checked on hover. The business
      name waits for Google's approval.*
- [x] 4.4 Published 2026-12-04 as campaign **ID 24590193252** with start date 2027-01-04,
      then set to **Paused**. Keywords show "Campaign is pending, Campaign is paused", so
      both locks hold.
- [x] 4.5 Rename "Ad group 1" to Polering and add the other five ad groups from the JSON,
      each with phrase + exact keywords and one RSA (15 headlines, 4 descriptions).
      Every ad was compared field by field with the JSON before saving, and Google's
      policy check passed for each. *Byta vs renovera: headlines 14–15 changed to
      "Ny strålkastare? Polera först" and "Ska du byta strålkastare?" to get the keywords
      into the headlines (JSON updated).*

| Ad group | Final URL |
|---|---|
| Besiktning | /stralkastare-besiktning |
| Polering | /stralkastarpolering |
| Problem | /gula-stralkastare |
| Pris | /priser |
| Byta vs renovera | /byta-stralkastare-pris |
| Område | /stralkastarpolering-stockholm, with keyword final URLs to each city page (solna, nacka, taby, huddinge, sodertalje, sollentuna, jarfalla, lidingo, haninge, tyreso) |

- [x] 4.6 25 campaign negatives (broad) from the JSON, including "själv" and "gör det själv".
      All show Level "Campaign", Broad match. None of them occurs in a keyword.
      *"xenon" was added and removed the same day: every keyword we bid on contains a
      headlight word, so "xenon" only blocked buyers such as "gula xenon strålkastare".
      "led", "lampa", "h7" and "h4" stay: next to our keywords they mean bulb or
      LED-upgrade searches.*
- [x] 4.7 Read-back 2026-12-04:
      - Keywords: 39/39 as in the JSON (Besiktning 6, Polering 7, Problem 6, Pris 5,
        Byta vs renovera 4, Område 11), match types right, å/ä/ö intact. The 11 Område
        keywords carry their city-page final URLs.
      - Ads: 6 RSAs, each showing 15 headlines. Final URLs read from the live ads, all
        six right and on the bare domain (Pris previews as `www.`, which 308-redirects
        to the bare domain anyway). Ad strength: Pris Excellent, Polering Good,
        Besiktning Good; Problem, Byta vs renovera and Område still "Pending". (The
        editor showed "Poor" while I typed Byta vs renovera and Område; that was a
        draft rating.)
      - Not yet read back after saving: the full headline text and the 4 descriptions
        of Polering, Besiktning, Problem and Pris. The audit (5.1) checks them.
      - Status: Paused, start date 2027-01-04.

All 9 landing pages and the 11 city pages returned 200 on 2026-12-04.

**Low search volume (watch after launch):** 22 of 39 keywords show "Low search volume"
and stay inactive until Google sees enough searches. That covers all 11 Område keywords,
"strålkastarpolering stockholm" and most long-tail Besiktning/Pris keywords. Those
searches are still caught by the active phrase keywords ("strålkastarpolering",
"polera strålkastare", "strålkastare besiktning", "strålkastarpolering pris" …), but they
land on that ad group's page instead of the city page. If the search terms report shows
city searches, check the landing page match before adding more city keywords.

## 5. Audit and hand-over
- [ ] 5.1 Spec audit: an independent agent in Chrome (read-only) checks the live campaign
      against the JSON.
- [ ] 5.2 Expert audit: a second agent, read-only and independent of 5.1, audits with the
      google-ads-expert skill (Skillshop Search Professional 2026).
- [ ] 5.3 A third agent, not involved in the build, checks each finding of 5.1 and 5.2 in the
      live account, then implements the ones that hold.
- [x] 5.4 Owner decision 2026-12-04: **full autonomy** for the implementing agent, with a
      spending ceiling of **60 kr/day in total** (Search + PMax combined). It may enable
      campaigns, set start dates and budgets, change account settings and rework or pause
      the PMax, never going above 60 kr/day combined. "Confirm it's you" prompts, new
      Google terms and billing details stay with the owner.
- [ ] 5.5 Verify the implementer's changes, update this plan and the JSON, push.

## 6. After launch (weekly)
Search terms → negatives · pause keywords with spend > 2× target CPA and 0 conversions ·
after 15–30 conversions switch to Maximize conversions → tCPA · import completed jobs
from admin as offline conversions.
