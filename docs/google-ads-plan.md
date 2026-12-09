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
- [x] **PMax campaign "Kristallklara Strålkastare" paused** on 2026-12-04 at 14:11 by the
      implementing agent (5.3, §7). Its budget stays at 50 kr/day but cannot spend while paused.
      Before any re-enable: fix its assets ("799 kr" and "5 års garanti" contradict the site's
      899 kr and 12 months), copy the Search negatives to account level, and keep the enabled
      total at or under 60 kr/day.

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
*Lifted 2026-12-04 at launch (§7): start date 2026-12-04, budget 60 kr/day, Enabled.*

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

**Low search volume (watch after launch):** 21 of 39 keywords show "Low search volume"
and stay inactive until Google sees enough searches. That covers all 11 Område keywords,
"strålkastarpolering stockholm" and most long-tail Besiktning/Pris keywords. Those
searches are still caught by the active phrase keywords ("strålkastarpolering",
"polera strålkastare", "strålkastare besiktning", "strålkastarpolering pris" …), but they
land on that ad group's page instead of the city page. If the search terms report shows
city searches, check the landing page match before adding more city keywords.

## 5. Audit and hand-over
- [x] 5.1 Spec audit: an independent agent in Chrome (read-only) checks the live campaign
      against the JSON. *Done: `docs/google-ads-audit-spec-2026-12-04.md` (A1).*
- [x] 5.2 Expert audit: a second agent, read-only and independent of 5.1, audits with the
      google-ads-expert skill (Skillshop Search Professional 2026).
      *Done: `docs/google-ads-audit-expert-2026-12-04.md` (A2).*
- [x] 5.3 A third agent, not involved in the build, checks each finding of 5.1 and 5.2 in the
      live account, then implements the ones that hold. *Done 2026-12-04; every decision,
      before/after value and read-back is in §7. Search went live the same day.*
- [x] 5.4 Owner decision 2026-12-04: **full autonomy** for the implementing agent, with a
      spending ceiling of **60 kr/day in total** (Search + PMax combined). It may enable
      campaigns, set start dates and budgets, change account settings and rework or pause
      the PMax, never going above 60 kr/day combined. "Confirm it's you" prompts, new
      Google terms and billing details stay with the owner.
- [x] 5.5 Verify the implementer's changes, update this plan and the JSON, push.
      *Read back live on 2026-12-04 after the run: campaigns table (Search Enabled 60 kr/day,
      PMax Paused), auto-apply (2 types on), 54 negatives, 42 keywords with the two "byta"
      keywords paused, Calls from ads Primary/One, CSP with www.gstatic.com and the consent stub
      ahead of the Ads config on the live pages. See §8 for the fixes made afterwards.*

## 6. After launch (weekly)
Search terms → negatives · pause keywords with spend > 2× target CPA and 0 conversions ·
after 15–30 conversions switch to Maximize conversions → tCPA · import completed jobs
from admin as offline conversions.

## 7. Audit implementation (2026-12-04)
Third agent (5.3), not involved in the build or the audits. Every finding was checked in the
live account before acting. A1 = `docs/google-ads-audit-spec-2026-12-04.md`,
A2 = `docs/google-ads-audit-expert-2026-12-04.md`. Chrome device `1031a318…` (listed as
"Browser 3" today; a macOS device now carries the name "Browser 1"), own tab only. Account
header read "186-123-3590 Stralkastarpolering.se", user teo@stralkastarpolering.se.

Start state (campaigns table, 2026-12-04 ~14:00): Search 100 kr/day Paused · PMax 50 kr/day
Enabled/Eligible · enabled total **50 kr/day**.

| Finding (audit and number) | Decision | Before | After | How verified |
|---|---|---|---|---|
| Baseline | — | Change history newest entry 11:58:36 "1 negative broad match keyword removed" (xenon) | Nothing changed between the audits and this run | Change history read before the first change |
| A2 #3, runbook 1: Search budget | implemented | 100 kr/day, Paused | **60 kr/day**, Paused | Campaigns table: "SEK60.00/day Paused"; "Total: Account SEK50.00/day" (PMax only, Search paused) |
| A2 #7, runbook 1: max CPC 20 → 15 kr | **rejected** | Maximize clicks, cap 20 kr | Unchanged: cap 20 kr | Reason: A2 itself expects Search to spend under 60 kr/day, so the cap does not protect the budget; it is just the bid in every auction. A click is worth more than 20 kr (899 kr booking or 400 kr call value at even 3–5 % conversion = 18–45 kr per click). Keyword Planner's high top-of-page range is 8–11 kr and PMax paid 7.86 kr for "strålkastarpolering", so the cap rarely binds; when it does, it is a contested high-intent auction worth winning. The 2 costliest keywords ("byta …") are paused instead (below) |
| A1 §2.1, A2 #1, runbook 2: PMax "Kristallklara Strålkastare" | implemented (paused, not removed) | Enabled/Eligible, 50 kr/day, Maximize conversions; ads claim "799 kr" and "5 års garanti" | **Paused** (budget left at 50 kr/day, unused while paused) | Campaigns → status dot → Pause; one attempt, not refused. Table: "SEK50.00/day Paused"; "Total: Account SEK0.00/day". Asset fixes (A2 §3.8) are a precondition for any re-enable, not done now: the paused ads cannot serve |
| A1 §2.2/§2.3/§2.6, A2 #2, §3.7: auto-apply | implemented | On for 14 types since 8/25/2026; "Add new keywords" (35 broad DIY terms) "Automatically applying soon" | **Off for 12:** Improve your responsive search ads · Add new keywords · Bid more efficiently with Target impression share / Maximize clicks / Maximize conversions / Maximize conversion value / Maximize conversions using a target CPA / Maximize conversion value using a target ROAS · Set a target CPA · Set a target ROAS · Adjust your CPA targets · Adjust your ROAS targets. **On for 2:** Use optimized ad rotation (the campaign already uses "Optimize"; nothing to change) · Upgrade your conversion tracking (its text: "Give credit for conversions across multiple ad interactions with data-driven attribution"; changes attribution only, never text, keywords, bids or budget) | Recommendations → Auto-apply settings → Manage. Ticks only save through the "Save changes to your auto-apply settings?" dialog that appears when you leave the page (JS clicks and tab switches discard them). After reload: "2 of 6 selected", "0 of 14 selected"; History: 2 "On", 12 "Off", total auto-applies "—" on every type (nothing was ever applied). Keywords still "1 - 10 of 39", no broad match |
| A2 #4: CSP blocks website call tracking (site) | implemented | `script-src` had no `www.gstatic.com`: `wcm/loader.js` was blocked and `_googWcmImpl` stayed the queue placeholder | `https://www.gstatic.com` added to `googleTag.script` in `next.config.ts`. Commit 0a2544d, live 14:11:52 | Before the push: tsc, eslint, `next build`. After: curl polled the live CSP once a minute until it changed. Chrome on /stralkastarpolering: loader.js and call-tracking_9.js load (200), `_googWcmImpl` is the real function, the wcm request returns 200, and there is no CSP "Refused" message on two loads (console capture proven with a test warning). `#google-wcc-debug` → Force: "Updated 3 element(s)", all 3 tel: links, in my tab only, for 9 s. A real forwarding number only appears after a real ad click. Not tested; no calls placed |
| A2 #18: consent order (site) | implemented | dataLayer: default (all denied) → js → config ×2 → update (granted, after window load). gtag passed `dma_cps=-` and `npa=1` to call tracking, even for visitors who had accepted | The inline head stub applies the stored `cookie-preferences` choice right after the default and before the Google Ads config (`lib/analytics/consent.ts`). The later update in `DeferredGoogleTagManager` stays as a fallback. Commit e2dcbe6, live 14:27:06 | tsc, eslint, `next build`, plus a node run of the stub for granted, denied, broken and missing prefs. Live dataLayer now: default → update → js → config ×2. Config pings: `gcd=13r3r3r2r5l1`, `npa=0`. A local test page (fake AW id, `_googWcmImpl` intercepted) shows gtag passing `dmaCps:"a", npa:"0"` with the new order and `"-"`/`"1"` with the old one. Live: call-tracking_9.js caches its wcm URL in localStorage for 3 h (key "label,number"), so my browser first replayed its pre-fix URL. After I removed that cached entry, the request read `dma=1&dma_cps=a&npa=0`, then a 302 to www.google.se/pagead/attribution/wcm (200), with no CSP error. Visitors with a cached pre-fix URL switch within 3 h |
| A2 #18: `url_passthrough` | **rejected** | Not set | Not set | Next.js `Link` navigates with its href prop, so gtag's decoration of DOM links never reaches the next page. The booking confirmation opens through `window.location.assign(data.confirmationUrl)` from the booking API. Either way the click ID would not reach the conversion page, so the setting adds nothing here |
| A2 #15, A1 "Overview recommendation cards", A2 §3.7: recommendation cards | implemented | Cards: "Add new keywords" (35, all Broad into Polering), "Use Display Expansion", "Opt in to Google Search Partner Network", "Unpause a campaign". I read all 35: mostly DIY ("…med tandkräm", "…biltema", "…autosol", "…slippapper", "…kit", "…för hand", "…utan maskin", "…insidan", "poleringsmedel …") plus generic synonyms ("polera framlyktor", "polera bilstrålkastare") | The first three **dismissed** (reason "I don't think this will improve my performance"); nothing applied. "Unpause a campaign" stays; the launch step answers it | After reload only "Unpause a campaign" shows under All; the Dismissed filter lists the three. Keyword auto-apply is off (row above), so the 35 cannot come back on their own. Their DIY words go into the negatives (step 4) |
| A2 #9, §3.3: "byta" keywords | implemented (paused, not removed) | "byta strålkastare" and "byta strålkastarglas" (phrase, Byta vs renovera) Enabled | **Paused**. "byta strålkastare pris" and "ny strålkastare pris" stay enabled | Toast "2 keywords paused". Keywords filtered on "byta": both rows "Paused", "byta strålkastare pris" Enabled. Reason accepted on intent: a bare "byta …" search wants a new part, often model-specific DIY; the price variants are where "renovera instead" can win |
| A2 #11, §3.3: 3 optional phrase keywords | implemented | — | Polering: "strålkastar polering", "strålkastar renovering", "renovering av strålkastare" (phrase) | Keywords table "1 - 10 of 42" (39 + 3); the 3 rows read Phrase match, Polering, "Under review". No broad match keyword in the account's table. The 35 suggested broad keywords were not added |
| A2 #10, §3.4: negatives | implemented, extended | 25 campaign negatives, all broad | **54.** The 23 from A2 (18 broad; 5 phrase: "för hand", "utan maskin", "bäst i test", "hur man", "hur gör man") plus 6 of mine, taken from the 35 suggestions and common Swedish DIY tricks: tips, myggmedel, myggspray, wd40, wd-40, blocket | Negative keywords tab "1 - 10 of 54"; a script over all 6 pages: missing 0, extra 0, every row Level "Campaign", no "xenon". A node check of all 54 against the 40 keyword texts (paused and new ones included): 0 self-blocks, 0 duplicates |
| A1 §1 "Buyer intent" row, §2 item 7: drop "led", "köpa", "mekonomen" | **rejected** (kept) | In the list | Unchanged | "led": mostly LED-bulb and extra-light shoppers; LED-headlight polishing searches are rare enough to give up. "köpa": people buying a part, the opposite of the service. "mekonomen": store, parts and kit searches; the PMax paid 105.31 kr for "mekonomen stockholm globen" with 0 conversions. The redundant pairs ("själv"/"gör det själv", "jobb"/"lediga jobb") are harmless and stay |
| A2 #12, §3.5: Problem ad | implemented | Ad strength **Average**. Headlines "Hela Stockholms län" and "Glansen håller med UV-skydd"; description "Renovera i stället för att byta. Klara glas och bättre ljusbild på 45–60 minuter." | Headlines **"Grumliga strålkastare?"** (22) and **"Gulnade strålkastare? 899 kr"** (28); description **"Gula, matta eller grumliga strålkastare? Vi polerar dem på plats för 899 kr per par."** (84). No pins | Asset details (same ad ID 833700636676 after the edit): 15 headlines and 4 descriptions, equal to the JSON with these three swaps; the old texts are gone. Ads table: Problem **Good** |
| A2 #13, §3.5: Område ad | implemented | Ad strength **Poor**. Headlines "Strålkastarpolering nära dig", "Gula glas blir klara igen", "Bättre ljusbild på vägen" | **"{KeyWord:Strålkastarpolering nära dig}"** (default text 28; the longest keyword it can insert is 30: "strålkastarpolering södertälje"/"…sollentuna"), **"Strålkastarpolering Stockholm"** (29), **"Polera strålkastare Stockholm"** (29). No pins | Asset details (ad ID 833650225161): 15 headlines and 4 descriptions, the three swaps in place, the other 12 headlines and the descriptions as in the JSON. Ads table: Område **Excellent**; path /stockholm unchanged. All 6 ads now: Pris, Byta vs renovera, Område Excellent; Polering, Besiktning, Problem Good |
| A2 #14, §3.6: structured snippets | implemented | None in the campaign | Two campaign-level snippets, header language Swedish. **Tjänster** (Google's Swedish label for "Service catalog"): Strålkastarpolering, PPF-skyddsfilm, Polering + PPF. **Grannskap** (Google's label for "Neighborhoods"): Stockholm, Solna, Nacka, Täby, Huddinge, Södertälje, Sollentuna, Järfälla, Lidingö, Haninge. Tyresö left out: 10 values is the limit | Assets → filter Structured snippet: both rows read back with all values, Level "Campaign", "Sök \| Strålkastarpolering \| Stockholm", "Pending · Under review", saved 14:51 and 14:52. The campaign's asset table now holds 25 rows |
| A2 #6: "Calls from ads" (ctId 7733018802) | implemented | Value 1 ("No currency set"), count **Every**, call length 60 s, Primary in Phone call leads | Value **SEK 400** (same value for each call, currency set to SEK), count **One**. Call length 60 s, Primary and data-driven attribution unchanged | Details page after a reload: "Value SEK400", "Count One conversion", "Call length 60 seconds". All conversions table: "Calls from ads · Call from Ads · Primary · One · 30 days". Each ad click now counts as at most one call lead, valued like a website call |
| A1 open items: the other conversion actions | checked, no change | — | — | **Klick på telefonnummer** (ctId 7929349430): details page Source "Phone number clicks" (the table only shows its category, "Call from Ads"); data source the Google tag AW-18407352152; Secondary, SEK1, One, 30 days. That is the right type for the site's tel: click event, and as a secondary action it never counts in Conversions. **Samtal från webbplats** (7929349427): "Calls from website", number 076-344 11 68, call length 60 s, SEK400, One, Primary. **Bokning (webb)** (7733540846): "Use different values. If there's no value, use SEK1", Every, 30 days, enhanced conversions through the Google tag, still "Misconfigured": no booking since the 2026-12-04 redeploy, as expected. The Phone call leads goal keeps "Business profile - Tracked call" as primary: real calls, and under Maximize clicks reporting only |
| A2 #16: AI features | kept, as A2 advises | AI Max off, text customization and final URL expansion off, automatically created assets off, broad match off | Unchanged | Campaign settings panel, read before launch: AI Max toggle off, "Text customization and Final URL expansion turned off", "Off: Use only assets I provide directly for my ads", "Off: Use keyword match types" |
| A1 "Drafts in progress: 1" | checked, nothing to do | — | — | The campaigns table now reads "Drafts in progress: 0" |
| A2 #17, runbook 8: launch | implemented, starting **2026-12-04** instead of A2's 12-05 | Start date 2027-01-04, **Paused** | Start date **2026-12-04**, status **Enabled** | Start date saved while the campaign was still paused; the settings panel read "Start date: December 4, 2026 · End date: Not set". Bidding read "Maximize clicks", max CPC limit ticked at SEK 20.00 (closed with Cancel). Enabled through Campaigns → status dot → Enable, one attempt, not refused; the "Resume campaigns" banner, which would also resume PMax, was left alone. Campaigns table right after: Search "SEK60.00/day · Eligible (Limited) · Missing enough relevant keywords", PMax "SEK50.00/day · Paused", **"Total: Account SEK60.00/day"**. Change history: "Start time changed from Jan 4, 2027, 12:00:00 AM CET to Dec 4, 2026, 2:59:29 PM CET" and "Status changed from paused to active" at 3:02:08 PM. Why today: every earlier step was read back by 14:57, and the ad schedule runs to 22:00, so waiting a day only loses hours of December demand |
| Statuses after launch | read back | Everything read "Not eligible: Campaign is paused, Campaign is pending" | **Ads:** all 6 Eligible (Pris, Byta vs renovera, Område Excellent; Polering, Besiktning, Problem Good). **Keywords:** 19 Eligible (the 3 new Polering keywords among them), 21 "Low search volume" (all 11 Område), 2 Paused. **Assets:** both snippets, 6 sitelinks, 6 callouts, call, logo and 7 images Eligible; business name and price asset still "Pending · Under review" | Ads table; keyword pages "1 - 10" to "41 - 42 of 42"; asset pages "1 - 10" to "21 - 25 of 25"; read 15:03–15:10. Change history: 47 entries, all by teo@stralkastarpolering.se except one from before this run ("Google Ads System · Internal tool · Standard goals changed", Kristallklara Strålkastare, 10:38). Nothing was auto-applied |
| A2 #5: Bokning (webb) "Misconfigured" | no change (as A2 advises) | — | — | Expected until the first real booking after the redeploy. No test booking placed (owner rule) |
| A2 #8: bidding later | no change now | — | — | Kept as the rule for later: Maximize conversions without a target at 15+ primary conversions in 30 days (at least 1 booking and 1 call), fallback check 2027-02-01 at 5+; tCPA only at 30+. Bid-strategy auto-apply is off, so nobody but a person can make this switch |
| A2 #19: booking buttons link to "/#booking" | done after launch, commits ae9ce32 and 4d763a6 (see §8) | Buttons on the ad landing pages sent visitors to the home page's form | The 18 pages Google Ads sends clicks to carry the booking form; their buttons stay on the page | Out of scope for this run (a landing-page change, not CSP or consent); the owner approved it after launch |
| A2 #20: account housekeeping | owner items | Data protection contacts "None"; lead form terms not accepted; no account-level negatives | Unchanged | Data protection contacts need personal data and lead form terms are a new agreement: both stay with the owner (lead forms are not used, so the terms are not needed). Account-level negatives only matter if PMax returns |

**End state (2026-12-04, 15:10).** Search "Sök | Strålkastarpolering | Stockholm" Enabled at 60 kr/day
(Maximize clicks, 20 kr cap, start 2026-12-04, Mon–Sun 06–22, Stockholms län Presence, Google
Search only); PMax "Kristallklara Strålkastare" Paused (50 kr/day, unused). Enabled total
**60 kr/day**. Auto-apply: 2 types on, 12 off. 42 keywords (2 paused), 54 negatives, 6 RSAs, 25 campaign
assets. Site: commits 0a2544d (CSP) and e2dcbe6 (consent order) live.
The 60 kr cap holds on daily budgets. Google may spend up to twice the daily budget on a single
day, but it never charges more than 30.4 × 60 kr in a calendar month.
*Read-back note: the campaigns table read correctly right after the launch, but at about
15:09–15:11 it and the change history served stale data (Search icon "Paused", "Total: Account
SEK0.00/day", 45 history entries without the two launch changes). The campaign's own header and
settings read "Enabled", start "December 4, 2026" the whole time, and by 15:12 the table read
Search Enabled at SEK60.00/day, PMax Paused, "Total: Account SEK60.00/day" again. If a later
check sees the same mismatch, read the campaign header before acting.*

**Owner items (not done by the agent):** data protection contacts (personal data); lead form
terms (not needed); the financial-services certification banner (not applicable to this business).

**Follow-ups:**
1. After the first real booking: Goals → Conversions → Bokning (webb) should read "Recording", with
   the value equal to the booking amount.
2. Call tracking: a real forwarding number only shows after a real ad click; check the first
   week's "Samtal från webbplats" and "Calls from ads" counts. Never place a test call.
3. The structured snippet header "Grannskap" lists municipalities; if Google flags a header
   mismatch, drop that snippet. The business name and price asset were still under review.
4. Weekly (§6): search terms → negatives. The 21 "Low search volume" keywords (all of Område)
   may stay idle; the active phrase keywords cover those searches.
5. Dismissed recommendation cards can come back; dismiss again, never "Apply all".
6. Bidding: switch per A2 #8 (above) once conversions are verified.
7. Before any PMax re-enable: see §1.
8. ~~Fake `_gcl_aw` click ID ("test-audit-claude") in the agents' Chrome profile.~~ Cleared
   2026-12-04, see §8.
9. GTM-5R4PWQ2N still returns 404 (unpublished container). Harmless; remove the tag or publish
   the container.
10. Left to the owner: the "ord. 1 499 kr" reference price on the site. An "ord." price must be
    one that was really charged; check Konsumentverket's guidance on price reductions before
    keeping it. (The booking buttons, A2 #19, were done after launch: see §8.)
11. Retract the owner's test conversion (booking `d0653be3-7a37-497d-a878-6c3aee9912aa`,
    899 kr): one-time scheduled task `headpol-retract-test-conversion`, 2026-12-05 16:00 UTC.
    If it did not run, or Google answered "not found", do it by hand: Goals → Conversions →
    Uploads, one RETRACT row for "Bokning (webb)" with Order ID = booking ID. Before 2026-12-11,
    so bidding sees it.
    **2026-12-05, about 15:55 UTC: not done, nothing uploaded.** The task ran, but Goals →
    Conversions → Uploads no longer has a "+" or "View templates". It only says "New data
    connections can be made in Data Manager". Data Manager → Connect product → File upload →
    Conversions only offers "measure offline conversions" or "improve website conversion
    measurement". Both create a standing data connection, which the task did not allow, so the
    wizard was cancelled. Connected products afterwards: GA4 and Business Profile only, no new
    connection. Before the run, Bokning (webb) read "Needs attention", All conv. 1.00, value
    899 kr (1–4 Dec), and "Inactive" in the Data Manager picker. Open options for the owner,
    before 2026-12-11: (a) approve a Data Manager file-upload connection for Bokning (webb) and
    upload the RETRACT row there; (b) send the one RETRACT through the Google Ads API
    (ConversionAdjustmentUploadService, order ID). The `stralkastarpolering-google` tools have no
    adjustment-upload tool yet, so this would be a small addition.
    **2026-12-06, 22:46 Stockholm: done (option b), on the owner's instruction.** RETRACTION
    uploaded through the API, validated first, accepted by Google (job 6013831653723968949).
    Verify on 2026-12-07 that 12-04 shows 0 conversions for Bokning (webb).
12. **2026-12-07: merged into the daily sales loop** (scheduled task `stralkastarpolering-sales-loop`,
    about 10:07 each morning; the Ads steps are in `docs/sales-loop/ADS.md`, same rules and 60 kr/day cap).
    Before that: scheduled task `stralkastarpolering-daily-ads-review` ran every day at 22:00
    (Opus 5.5) through the `stralkastarpolering-google` API tools (Google Ads, Search Console,
    GA4), the terminal and Chrome (deviceId 1031a318). It applies changes the data justifies
    within this plan's rules and the 60 kr/day cap, and writes a report to
    `stralkastarpolering-google/reports/YYYY-MM-DD.md`. Set up 2026-12-04.

## 8. Fixes after launch (2026-12-04)
The owner reported four issues after the launch and approved one site change (A2 #19). All were
handled the same day, except the retraction of the owner's test conversion, which Google only
accepts a day after the click (follow-up 11).

| Issue | Cause | Fix | Verified |
|---|---|---|---|
| "Boka tid" stays grey with no explanation | The button is disabled until every field passes validation. A 4-digit postcode ("1420") or an address shorter than 8 characters failed silently. Browser autofill never fires blur, so even the postcode error stayed hidden | Commit 5545f4b: once a slot is chosen, a list under the button names what is missing or wrong (empty fields, email, phone, address, postcode, out of area, withdrawal-consent box). Commit 3ed25b8: fields still to fill in and the unticked box show as neutral text; only wrong entries (email, phone, address, postcode, area) are red. Validation rules unchanged | Live: day 6, 12:00 and postcode "1420" show three hints under the disabled button. Nothing was submitted. 3ed25b8: Vercel deploy succeeded 14:33 UTC and the live booking chunk has the neutral/red switch |
| "Missing enough relevant keywords" (Search: Eligible (Limited)) | 21 of 42 keywords had Low search volume. The common wordings "billyktor", "lyktor" and "polering av" were missing | 11 phrase keywords added to Polering (Keyword Planner volumes in the JSON note). 42 → 53 keywords: 9 pending review, 2 Low search volume. Checked against all 54 negatives: none blocked | Keywords page after saving. Google may keep the hint: it also pushes broad match and AI Max, which stay off by design (A2 #16) |
| "Bokning (webb)" Misconfigured | Tooltip: "Conversion has not received tag pings in the last 7 days", last ping Aug 29, 2026 18:39. The site only sends this conversion on /bokningsbekraftelse after a booking, and until this morning the site's tag pointed at another account | No change needed. The status should clear once the next real booking pings the tag | Tooltip read live. Agents never place test bookings. An owner's own booking would also ping the tag. It should not count as an ad conversion unless that browser clicked one of the ads first (not verified) |
| Ad visitors had to leave the landing page to book (A2 #19; owner: "Yes, add it") | Every booking button on the pages the ads send clicks to went to the home page's form ("/#booking" or "/?service=…#booking"), so an ad click meant a second page load before the form | Commit ae9ce32: the six ad final URLs show the booking form after the page sections. Their buttons, price cards, text links and the header and footer "Boka" links scroll to it on the same page and pick the service; query parameters already in the URL are kept. The header now drops the hidden "/sv" segment before comparing paths, so the server render also gets the booking link and the active menu item right. Commit 4d763a6 added the other pages docs/google-ads-search-build.json sends clicks to: the 10 Område keyword final URLs, and /ppf and /polering-ppf (sitelinks and price assets). 18 pages in all, listed in `AD_LANDING_SLUGS` (`lib/content/slugs.ts`). The FAQ and Före & efter sitelinks keep linking to the home page's form: a form there would push their content down. Other pages unchanged. Add a slug to that list when an ad, keyword or asset gets a new URL | Local production build (ae9ce32): each ad page has one form and no link to "/#booking"; price-card clicks pick ppf, polering and polering-ppf; no console errors. Live, ae9ce32 (15:02 UTC): on /priser the PPF card's "Boka tid" opened the form on the page with PPF-folie picked (`/priser?service=ppf#booking`). Live, 4d763a6 (15:15 UTC): the HTML check passes on all 18 pages, 6 other pages unchanged, and on /ppf "Boka tid" opened the form on the page with PPF-folie picked; no console errors. Nothing was booked |
| Still "Misconfigured" after the owner's own booking (searched "stralkastarpolering" in incognito, clicked the ad, booked; reported 14:52 UTC) | Google's status lag; the tag worked. By about 18:10 UTC "Bokning (webb)" read Active with 1 conversion worth 899 kr (1–4 Dec). It is the owner's test: booking `d0653be3-7a37-497d-a878-6c3aee9912aa` (booked 14:51 UTC with the owner's teo@ address, 899 kr) is the only booking created that day; the other upcoming web booking was made on 2 Dec, before launch. The admin records that visit as Organic search, landing "/", no gclid. With auto-tagging on and final URL expansion off, an ad click lands on an ad page with a gclid that the site stores as Google Ads, so that visit most likely started from an unpaid result and Google matched the conversion to the owner's ad click another way (not verified) | Booking cancelled in admin at 18:17 UTC without the customer email (reason logged; unpaid, nothing to refund). Its conversion gets retracted with a conversion adjustment (Order ID = booking ID, RETRACT). Google applies adjustments reliably only 24 h after the click, and they reach bidding only within 7 days, so the one-time scheduled task `headpol-retract-test-conversion` uploads it on 2026-12-05 at 16:00 UTC (17:00 Stockholm) and records the result here and in follow-up 11. **2026-12-05, about 15:55 UTC: not uploaded.** Uploads now only says "New data connections can be made in Data Manager", and Data Manager's file upload needs a standing connection, which the task did not allow. Nothing was changed. The conversion still counts; the options are in follow-up 11 | Google Ads conversions page, about 18:10 UTC: Bokning (webb) Active, All conv. 1.00, value 899.00; Klick på telefonnummer (secondary) Active, 1.00. Admin: booking Cancelled 04/12/2026 19:17 Stockholm time. Earlier, at 15:05 UTC, it still read Misconfigured (last ping Aug 29) and the site-side checks found no fault: label nfWqCO7v0eccENjOp8lE and AW-18407352152 match Google Ads' setup tab, the CSP allows Google's endpoints including the cookieless `pagead2.googlesyndication.com/ccm/collect`, and Vercel logged no errors for the booking API or the confirmation page |

**Fake ad-click data removed.** At 10:43 an earlier agent opened
`/stralkastare-besiktning?gclid=test-audit-claude`, which left that click ID in the Chrome
profile in the `_gcl_aw` cookie, `_gcl_ls`, the site's `booking_attribution_v2` and the
call-tracking cache. A booking from that browser would have been attributed to Google Ads.
All four were removed; only the `_gcl_au` cookie and the consent keys remain.

**Chrome profile names swap.** Around 13:38 both Claude in Chrome browsers reconnected and their
labels flipped. The right profile is **deviceId `1031a318-3064-48da-a1e0-de6eae5014a6`**
(labelled "Browser 2" since then). Pick the browser by deviceId, never by label.

**GA4 restored (2026-12-04, owner: "Yes, add GA4").** GA4 property 551725693 had recorded no
sessions since 2026-11-20: the site never loaded G-5FC03QW2M4 itself (it only came through
GTM-5R4PWQ2N, which 404s), and GA4 was linked to another Ads account (297-757-5347). Commit
71395c2 configures G-5FC03QW2M4 on the same gtag.js as AW-18407352152 (Consent Mode applies) and
sends a GA4 `purchase` (key event) with the booking id as transaction_id next to the Ads booking
conversion. CSP already allowed `*.google-analytics.com`. Live check: dataLayer configs AW, G-, AW
call label; `region1.google-analytics.com/g/collect?tid=G-5FC03QW2M4` fires (gcs=G100 in a browser
that has not accepted cookies, so it is a cookieless ping and not in Realtime); no console errors.
GA4 → Google Ads link created to **186-123-3590** (googleAdsLinks/16481522139, personalization on).
The old link to 297-757-5347 (googleAdsLinks/16118774890) was removed the same evening on the owner's go-ahead; 186-123-3590 is now the only linked Ads account.

## 9. Daily review log
- **2026-12-06:** 2 campaign negatives added, broad: "slipa" (search terms "slipa strålkastare",
  "slipa lyktglas") and "polerkit" ("polerkit strålkastare"; the broad negative "kit" does not
  match the compound word). Checked against all keywords: none blocked. Negatives 54 → 56.
  Noted, not changed: on 2026-12-05 22:10 Stockholm someone signed in as teo@ applied an
  "Add new keywords" recommendation in the web UI (client type Recommendations; KEYWORD
  auto-apply is still paused), adding 8 exact keywords to Polering. 6 of them are DIY wordings
  ("…med tandkräm", "…för hand", 4 × "biltema") that the campaign negatives block, so they cannot
  serve; "polera bilstrålkastare" and "polera strålkastare av glas" are fine. Keywords 53 → 61.
  Owner confirmed that evening: they applied that card themselves.
- **2026-12-06, evening:** the account is paused for payment ("Your account is paused – make a
  payment", Ads web UI); no impressions since the 19:00 hour on 12-05. Owner item; nothing changed
  for it. On the owner's instruction ("remove it") the test conversion (follow-up 11) was
  retracted through the API: ConversionAdjustmentUploadService, RETRACTION on Bokning (webb),
  order ID `d0653be3-7a37-497d-a878-6c3aee9912aa`, 22:46 Stockholm, accepted (job
  6013831653723968949), script `stralkastarpolering-google/retract_test_conversion.py`, logged in
  changes.jsonl. Check on 12-07 that 12-04 shows 0 Bokning (webb) conversions.
- **2026-12-07:** the owner asked to clear the notification bell. Done in Chrome (teo@) and the API:
  - **Business logo:** the site's yellow "S" (asset 445633962247, already in the library) set as the
    account-level BUSINESS_LOGO; status Eligible.
  - **Remove 3 redundant keywords** (Polering): [strålkastarpolering], "polering strålkastare",
    "renovera strålkastare" removed; the phrase keywords "strålkastarpolering", "polera
    strålkastare" and "renovering strålkastare" in the same ad group still cover them.
  - **Maximize conversions:** dismissed through the API. 0 primary conversions in the last 30
    days (11 clicks, 118 kr), well under the 15-conversion switch rule.
  - **"1 campaign focus is unconfirmed"** ("focused on clicks, but your account tracks
    conversions"): left as is. Google's only fix is a new bid strategy, the same switch as
    above; it clears itself when the campaign moves to conversion bidding.
  - "Remove conflicting negative keywords" (+5.4 %) pointed at the exact DIY keywords from the
    12-05 card. On the owner's go-ahead the 6 keywords were removed through the API (not
    Google's Apply, which would have deleted the "biltema" negative): "polera strålkastare med
    tandkräm", "polera strålkastare för hand", "polera strålkastare biltema", "biltema polera
    strålkastare", "biltema strålkastare polering", "polera lyktor biltema". The negatives stay.
    Enabled keywords now 50.
  - **Dynamic images** (DYNAMIC_IMAGE_EXTENSION_OPT_IN, account level) applied through the API on
    the owner's go-ahead.
  - Optimization score 77.4 % → 92 %. Left: Customer Match (+2.6 %, skipped: needs customer
    contact uploads + consent) and the Maximize conversions switch (rule: 15 conversions).
- **2026-12-07, 22:00 review:** ads resumed in the 19:00 hour (payment stop over); 12-04 test
  conversion now shows 0 Bokning (webb) (retraction done). Quality Score showed BELOW_AVERAGE ad
  relevance on most Polering keywords, so a **second Polering RSA** was added (ad 833992862620,
  same final URL /stralkastarpolering, path polera/billyktor) with headlines in the searched
  words (billyktor, lyktor, framlyktor, polering av, renovering, fixa); claims only from the
  first ad. Polering RSAs 1 → 2. Bidding unchanged (Maximize clicks, 20 kr ceiling).
  **Removed the same evening on the owner's instruction** ("remove it"): "renovering" can mean
  a bathroom renovation and "lyktor" can mean buying new lights. Polering RSAs back to 1.
  Owner rule for future ad copy: avoid "renovering" and bare "lyktor"; speak of polishing
  strålkastare. Instead, on the owner's go-ahead, headline 11 of the Polering RSA (ad
  833781485750) changed "Bättre ljusbild på vägen" → "Polera billyktor i Stockholm" (the benefit
  stays in description 4). Same ad ID; goes back through Google review.
- **2026-12-09, sales loop run 4:** 12-08 was the first full day after the restart: 81 impressions,
  8 clicks, 119.79 kr (CPC 15.0 kr; Google's up-to-2x daily over-delivery on a 60 kr budget, averaged
  out over the month: launch to date 59 kr per calendar day, ≈ 74 kr per day on the 4 days ads served), 0 Bokning (webb). Added campaign
  negatives (broad) "cream", "kräm", "slipning" (product / DIY sanding searches). A phrase negative
  "göra rent" was added and removed the same run: "göra rent strålkastare bil" took yesterday's
  only morning click, and cleaning searches are kept like "putsa"/"fixa" (buyer intent until the
  data says otherwise). Bidding unchanged (Maximize clicks, 20 kr ceiling); ceiling decision after
  12-10 as planned. Budget stays 60 kr (lowering to 30 would hard-cap a day at 60 kr but halve clicks).
