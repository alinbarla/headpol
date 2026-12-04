# Google Ads audit 1: live campaign vs spec (2026-12-04)

Independent read-only audit in Chrome of campaign 24590193252 "Sök | Strålkastarpolering | Stockholm" (account 186-123-3590), compared with
`docs/google-ads-search-build.json`. The auditing agent's report is copied below unedited.

---

The campaign is built as the JSON specifies and both spend locks hold. Four things outside the build can still waste money. The PMax campaign is still live. Auto-apply is about to add Broad DIY keywords to Polering. Auto-apply could also switch the bidding. Bokning (webb) has no pings.

The audit was read-only, in account 186-123-3590, today (2026-12-04). I never clicked Save, Apply, Enable, Pause, Remove, Dismiss or Create, and I typed nothing and pressed no keys. I opened six settings sections only to read their switches, and closed each one with "Cancel". I closed the Tag Manager panel with X ("Workspace Changes: 0"). No sign-in or "Confirm it's you" prompt appeared, and I edited no files.

How to read the table:
- Severity is given only on MISMATCH and RISK rows; OK rows show "—".
- **LSV** means the status "Not eligible Low search volume, Campaign is pending, +1".
- **P/P** means "Not eligible Campaign is pending, Campaign is paused".
- Keywords in "…" are Phrase match and [ … ] are Exact match, as Google shows them.
- "In-page diff" means a script compared exact strings on the page with the JSON. I report its counts where it doesn't print every string.

## 1. Findings

| Area | Item | Spec | Observed (literal) | Verdict | Severity |
|---|---|---|---|---|---|
| Campaign | Status | Paused (spend lock) | Settings "Paused"; campaign list "Paused"; diagnostics "Status: Paused" and "Your campaign can't run because it is paused" | OK | — |
| Campaign | Start / end date | 2027-01-04 | "Start date: January 4, 2027 End date: Not set"; Overview "Campaign published · Starts Jan 4, 2027"; Impressions "Upcoming", Clicks "Upcoming" | OK | — |
| Campaign | Networks | Search only | "Google Search Network"; "Include Google search partners" checked=false; "Include Google Display Network" checked=false | OK | — |
| Campaign | Locations and location option | Stockholms län, Presence | "Stockholm County, Sweden (county)", Reach "7,100,000"; "Presence: People in or regularly in your included locations" checked=true; "Presence or interest…" checked=false | OK | — |
| Campaign | Languages | Nothing to set | The settings drawer has no Languages row | OK | — |
| Campaign | Ad schedule | Mon–Sun 06:00–22:00 | Mondays to Sundays, each "6:00 AM - 10:00 PM", bid adj. "—"; time zone "(GMT+01:00) Central European Time" | OK | — |
| Campaign | Bidding | Maximize clicks, max CPC 20 kr | "Maximize clicks"; "Set a maximum cost per click bid limit" checked, "20.00" SEK. The same panel says "Maximize conversions is recommended for your campaign" | OK | — |
| Campaign | Budget | 100 kr/day | "SEK100.00/day" | OK | — |
| Campaign | Goals | Purchases + Phone call leads | "Campaign-specific: Phone call leads, Purchases"; note "Conversion goals are used for reporting" | OK | — |
| Campaign | AI Max | Off | "Optimize your campaign with AI Max" switch aria-checked="false"; Text customization false; Final URL expansion false; summary "Text customization and Final URL expansion turned off" | OK | — |
| Campaign | Broad match | Off | "Off: Use keyword match types" | OK | — |
| Campaign | Automatically created assets | — | "Off: Use only assets I provide directly for my ads"; the DSA website field is empty | OK | — |
| Campaign | Brand settings | — | Branded searches "Showing ads on all relevant searches"; Brands "Limiting to: 0 brand lists / Excluding: 0 brand lists" | OK | — |
| Campaign | Other settings | — | Ad rotation "Optimize: Prefer best performing ads"; Customer acquisition "Bid equally for new and existing customers"; Customer retention "Off"; Value rules "No rule set"; Promotion mode "Off"; Channel prioritization "All channels set to high priority"; URL options "No options set"; IP exclusions "No exclusions set"; EU political ads "Doesn't have EU political ads" | OK | — |
| Campaign | Diagnostics | — | Items: "Campaign is paused", "Campaign is pending", "Missing enough relevant keywords" (warning), "New bid strategy is learning". Chips: Audiences warning, Budget & bidding info, Account/Ads/Goals check. The keyword item opens with "Your ads are not showing as often as they could." and suggests adding keywords; I saw its "Add keywords" button and did not click it. Campaign list status: "Missing enough relevant keywords, Bid strategy learning" | RISK | low |
| Ad groups | Count and names | 6 | "1 - 6 of 6": Problem, Polering, Område, Besiktning, Byta vs renovera, Pris. All "Enabled", "Standard", "Not eligible Campaign is paused, Campaign is pending" | OK | — |
| Keywords | Total | 39, phrase + exact | "1 - 39 of 39", all "Enabled". In-page diff vs JSON per ad group: missing 0, extra 0, match-type mismatches 0, NFD 0 | OK | — |
| Keywords | Besiktning | 6 | "anmärkning strålkastare" LSV · "grumliga strålkastare besiktning" LSV · "matta strålkastare besiktning" LSV · "strålkastare besiktning" P/P · "strålkastare underkänd besiktning" LSV · [strålkastare besiktning] P/P; final URL "—" | OK | — |
| Keywords | Polering | 7 | "polera strålkastare" P/P · "polering strålkastare" P/P · "renovera strålkastare" P/P · "strålkastarpolering stockholm" LSV · "strålkastarpolering" P/P · "strålkastarrenovering" P/P · [strålkastarpolering] P/P; final URL "—" | OK | — |
| Keywords | Problem | 6 | "grumliga strålkastare" P/P · "gula strålkastare" P/P · "gulnade strålkastare" P/P · "matta strålkastare" P/P · "strålkastare dålig ljusbild" LSV · "suddiga strålkastare" LSV; final URL "—" | OK | — |
| Keywords | Pris | 5 | "polera strålkastare pris" P/P · "pris polering strålkastare" P/P · "renovera strålkastare pris" LSV · "strålkastarpolering pris" P/P · "vad kostar strålkastarpolering" LSV; final URL "—" | OK | — |
| Keywords | Byta vs renovera | 4 | "byta strålkastare pris" P/P · "byta strålkastare" P/P · "byta strålkastarglas" P/P · "ny strålkastare pris" LSV; final URL "—" | OK | — |
| Keywords | Område and keyword final URLs | 11, with keywordFinalUrls | All LSV. "polera strålkastare stockholm" → /stralkastarpolering-stockholm · "strålkastarpolering haninge" → /stralkastarpolering-haninge · "…huddinge" → /stralkastarpolering-huddinge · "…järfälla" → /stralkastarpolering-jarfalla · "…lidingö" → /stralkastarpolering-lidingo · "…nacka" → /stralkastarpolering-nacka · "…södertälje" → /stralkastarpolering-sodertalje · "…sollentuna" → /stralkastarpolering-sollentuna · "…solna" → /stralkastarpolering-solna · "…täby" → /stralkastarpolering-taby · "…tyresö" → /stralkastarpolering-tyreso. All on https://stralkastarpolering.se; URL mismatches 0 | OK | — |
| Keywords | Low search volume count | Plan 4.7: "22 of 39" | 21 of 39 are LSV (Besiktning 4, Byta vs renovera 1, Område 11, Polering 1, Pris 2, Problem 2); the other 18 are P/P | MISMATCH | low |
| Keywords | Can Område serve? | — | All 11 Område keywords are LSV, so none of them, and none of the city final URLs, is eligible at launch | RISK | med |
| Negatives | List | 25 from JSON | "1 - 25 of 25": begagnad, biltema, clas ohlson, diy, glödlampa, gör det själv, gratis, h4, h7, jobb, jula, kit, köpa, kurs, lampa, led, lediga jobb, mekonomen, polermedel, polish, själv, tandkräm, utbildning, video, youtube | OK | — |
| Negatives | Level, match type, other lists | Campaign, broad | All Level "Campaign", "Broad match". Shared lists: "You don't have any negative keyword lists yet". Account-level negatives: "None" | OK | — |
| Negatives | Diff vs JSON | 25 | Missing 0, extra 0; "xenon" absent | OK | — |
| Negatives | Self-blocking | None (plan 4.6) | 0 of 25 appear in any of the 39 keywords (checked as whole words and as substrings) | OK | — |
| Negatives | Buyer intent (my judgment) | — | "led" also blocks LED-headlight polishing searches such as "polera led strålkastare". "köpa" works against the Byta vs renovera intent, e.g. "köpa ny strålkastare". "mekonomen" blocks workshop price comparisons. Redundant pairs: "själv" already covers "gör det själv", and "jobb" covers "lediga jobb" | RISK | low |
| RSAs | Count, type, status | 6 RSAs | "1 - 6 of 6"; all "Enabled", "Responsive search ad", "Not eligible Campaign is pending, Campaign is paused" | OK | — |
| RSAs | Final URL and paths (stored ad data) | Per JSON | Pris /priser, "priser", no path2 · Byta vs renovera /byta-stralkastare-pris, "byta"/"eller-renovera" · Område /stralkastarpolering-stockholm, "stockholm", no path2 · Problem /gula-stralkastare, "gula"/"strålkastare" · Polering /stralkastarpolering, "polering"/"stockholm" · Besiktning /stralkastare-besiktning, "besiktning"/"strålkastare". All on https://stralkastarpolering.se, "automated: false", generatedVisibleDomain "stralkastarpolering.se" | OK | — |
| RSAs | Pris display line | Bare domain | The ads table shows "www.stralkastarpolering.se/priser"; www returns 308 to the bare domain | OK | — |
| RSAs | Headlines and descriptions | 15 + 4 per ad | Each ad has 15 Headline and 4 Description assets at ad level. In-page diff vs JSON: missing 0, extra 0 on all 6. The first Område read showed 10/1 because the table only renders visible rows; after scrolling it read 15/4 with 0 missing. Literal Pris examples: "Klart på 45–60 minuter", "Fast pris 899 kr per par", "Slipning, polering & UV-skydd" | OK | — |
| RSAs | Characters | å/ä/ö, en dash in 45–60 | Code points found: å U+00E5, ä U+00E4, ö U+00F6 and – U+2013 in all 6 ads; Ä U+00C4 in Byta vs renovera; NFD 0 | OK | — |
| RSAs | Pins, added by | None | Pinned "None" on every headline and description; Added by "Advertiser" | OK | — |
| RSAs | Ad strength | Plan 4.7: Pris Excellent, Polering Good, Besiktning Good; Problem, Byta vs renovera, Område "Pending" | Ads table: Pris "Excellent", Byta vs renovera "Excellent", Område "Poor", Problem "Average", Polering "Good", Besiktning "Good". Asset-detail headers: Pris "Good", Byta vs renovera "Excellent", Område "Average", Problem "Average", Polering "Good", Besiktning "Good". Område's only unmet tip is "Include popular keywords in your headlines"; Problem's tips ask for more keywords in headlines and descriptions | MISMATCH | low |
| RSAs | Assets per ad | Plan 4.3: 42 | "1 - 42 of 42" on the Pris, Byta vs renovera and Område pages (15 headlines + 4 descriptions + 7 images + call + 6 sitelinks + 6 callouts + logo + price + business name) | OK | — |
| RSAs | Approval / policy | — | Every asset shows "Not eligible", and the popup gives only the paused/pending reasons. Policy manager: "You don't have any ad issues" | RISK | low |
| Assets | Level and source | Campaign level | Associations "1 - 23 of 23": all Level "Campaign", Added by "Advertiser", "Dec 4, 2026, 11:25 AM". No account-level assets. "Expanded final URL assets": "No assets match your filters". Asset optimization: "You don't have any suggestions for now" | OK | — |
| Assets | Sitelinks | 6, per JSON | All "Eligible": Priser · Polering 899 kr per par · Moms och garanti ingår → /priser; Före och efter · Se resultat från riktiga jobb · Gula glas blir klara igen → /fore-bilder; Inför besiktning · Matta glas ger anmärkning · Vi fixar dem på plats → /stralkastare-besiktning; Vanliga frågor · Pris, tid och garanti · Svaren vi ger oftast → /faq; PPF-skyddsfilm · Skydd mot stenskott · 1 899 kr per par → /ppf; Polering + PPF · Polering och skyddsfilm · 2 599 kr per par → /polering-ppf | OK | — |
| Assets | Callouts | 6, per JSON | All "Eligible": Vi kommer till dig · 12 månaders garanti · UV-skydd ingår · Fast pris · Moms ingår · Klart på 45–60 min | OK | — |
| Assets | Call | 076-344 11 68 | "076-344 11 68", "Eligible" | OK | — |
| Assets | Price | 3 items, per JSON | "Pending Under review"; language "sv". Polering "899,00 kr", "Per par, UV-skydd ingår" → /priser; PPF-folie "1 899,00 kr", "Skyddsfilm mot stenskott" → /ppf; Polering + PPF "2 599,00 kr", "Paket, bästa skyddet" → /polering-ppf | RISK | low |
| Assets | Business name | "Strålkastarpolering" | "Strålkastarpolering", "Pending Under review" | RISK | low |
| Assets | Logo | Yellow "S" | 360×360 yellow "S", "Pending Under review" | RISK | low |
| Assets | Images | 7 | 7: one 1200×628 "Eligible"; four 912×912 and two 820×820 "Pending Under review" | RISK | low |
| Assets | Location asset | Not added | None | OK | — |
| Conversions | Bokning (webb) | Primary, account default, count every, 30 days; any ping since the redeploy | "Website", "Misconfigured", "Primary", "Every", "30 days", included in account-level goals "Yes". Popup: last event ping Aug 29, 2026 at 6:39 PM and no pings in the last 7 days, so **none since the 2026-12-04 redeploy**. Goal row: "Account-default · Purchase · Campaigns 2 of 2 · Primary conversion actions 1 · Misconfigured". This is expected: the event only fires on a completed booking, and the redeploy was today | RISK | med |
| Conversions | Samtal från webbplats | Count one, ≥ 60 s, 400 kr, primary | "Website", "Awaiting conversions", "Primary", "One", "30 days", account-level "No"; popup says it was recently created and can take up to 48 h to record | OK | — |
| Conversions | Klick på telefonnummer | Click on number, count one, secondary | Source "Call from Ads", "Awaiting conversions", "Secondary", "One", "30 days", account-level "No". Data manager lists it under the Google tag source "Stralkastarpolering.se" | RISK | low |
| Conversions | Phone call lead goal | Plan 2.4: Business Profile actions "not needed" | "Phone call lead · Campaigns 2 of 2 · Primary conversion actions 3 · Needs attention". The 3 primary actions: Calls from ads ("Call from Ads", Every, 30 days), Business profile - Tracked call ("Other", One, 30 days, "No"), Samtal från webbplats. Under Maximize clicks this is reporting only. It would become a bidding signal if a Maximize-conversions auto-apply lands | RISK | low |
| Conversions | Other actions | — | "1 - 9 of 9". Also Business profile - Call, Local actions - Directions, Business profile - Directions, Local actions - Other engagements: all "Awaiting conversions", Primary, account-level "No". Goals Contact, Get directions and Engagement: "Campaigns 0 of 2", "Needs attention" | OK | — |
| Conversions | Tag | AW-18407352152 on the site | Tag Manager panel: "Container quality: Excellent", sending data, no issues. Data manager: tag "Stralkastarpolering.se" feeds Samtal från webbplats, Klick på telefonnummer and Bokning (webb). Live home page (curl): AW-18407352152 ×3, AW-18407352152/bXv8CLOKgcUdENjOp8lE ×2, AW-18407352152/2ETWCLaKgcUdENjOp8lE ×2, GTM-5R4PWQ2N ×1, no AW-18409115873 | OK | — |
| Account | Auto-apply: Add new keywords | Phrase + exact only | **ON.** Recommendations page: "Automatically applying soon · Add new keywords · View 35 recommendations". I read 10 of 35 ("1-10 of 35"). All are "Broad", into "Polering" of this campaign: polera strålkastare med tandkräm; polera strålkastare för hand; polera strålkastare av glas; biltema strålkastare polering; polera lyktor med tandkräm; polera bilstrålkastare; biltema polera strålkastare; polera lyktor biltema; polera strålkastare biltema; strålkastare polering kit. 7 of the 10 contain a campaign negative (tandkräm ×2, biltema ×4, kit ×1); 3 contain none | RISK | high |
| Account | Auto-apply: bidding | Maximize clicks, 20 kr cap | **ON:** Bid more efficiently with Target impression share / Maximize clicks / Maximize conversions / Maximize conversion value / Maximize conversions using a target CPA / Maximize conversion value using a target ROAS; Set a target CPA; Set a target ROAS; Adjust your CPA targets; Adjust your ROAS targets. None is pending now: the page says only 1 recommendation type is about to apply | RISK | med |
| Account | Auto-apply: ads and measurement | — | **ON:** "Improve your responsive search ads" (can change the RSA text), "Upgrade your conversion tracking", "Use optimized ad rotation" (the campaign already uses Optimize) | RISK | med |
| Account | Auto-apply: types off, totals, history | — | OFF: Add broad match keywords; Use Display Expansion; Use optimized targeting; Remove redundant keywords; Remove conflicting negative keywords; Add store visits as an account default goal. "Maintain your ads 3 of 6 selected", "Grow your business 11 of 14 selected". "Your budget won't be increased by these recommendations automatically applying." History: all 14 "Turned on 8/25/2026", total auto-applies "—", last auto-applied "—" | OK | — |
| Account | Optimization score | — | "—" for both campaigns | OK | — |
| Account | Status, policy, settings | — | "Account: Active"; "You don't have any account issues"; "You don't have any ad issues"; Auto-tagging "Yes"; Call ads "Call reporting on"; Data protection contacts "None" (warning) | OK | — |
| Account | Overview recommendation cards | — | "Use Display Expansion" and "Opt in to Google Search Partner Network"; neither has been applied, and both networks are off | OK | — |
| PMax | Kristallklara Strålkastare | Plan step 1: the owner pauses it | Dot "Enabled", status "Eligible", "SEK50.00/day", Performance Max, Maximize conversions, optimization score "—". Nov 7–Dec 4: 1 impression, 0 clicks, SEK0.00. Banner: no impressions or clicks in the last 30 days. Account total "SEK50.00/day" | RISK | high |
| Other | Drafts | — | "Drafts in progress: 1"; expanding the row showed nothing; the Drafts tab is empty | RISK | low |
| Other | Landing pages | Plan: all 200 | Plain GET with curl from this machine today. All 20 JSON URLs (6 ad final URLs, 10 city keyword URLs, 4 more sitelink/price URLs) returned 200. https://www.stralkastarpolering.se/priser returns 308 to https://stralkastarpolering.se/priser | OK | — |
| Other | robots.txt | — | "User-Agent: *", "Allow: /", Disallow /api/, /admin, /bokningsbekraftelse, /smootherly. No AdsBot rule, and no landing page is disallowed | OK | — |

## 2. Would waste money or block serving (priority order)

1. **The PMax campaign "Kristallklara Strålkastare" is live.** It is "Enabled"/"Eligible" at "SEK50.00/day" on Maximize conversions, and its Purchase goal is "Misconfigured". It is the only campaign that can spend right now, and the account is "Active". Plan step 1 (owner pauses it) is still open.
2. **Auto-apply "Add new keywords" is ON and "Automatically applying soon"** for 35 recommendations. All 10 I read are Broad keywords with DIY intent, going into Polering. They would break the phrase-plus-exact design once the campaign runs.
   - Three of them contain no negative word: "polera strålkastare för hand", "polera strålkastare av glas", "polera bilstrålkastare".
   - The other seven can still match related searches that leave out the negative word.
3. **The bidding auto-apply types are ON.** Any of them could replace Maximize clicks and its "20.00" SEK cap with a conversion strategy. The settings panel already shows "Maximize conversions is recommended for your campaign". Nothing is pending now.
4. **Bokning (webb) is "Misconfigured"** (last ping Aug 29, 2026 at 6:39 PM). That is expected until the first real booking after today's redeploy. Until then, conversion bidding has no purchase signal: the PMax now, or Search if an auto-apply switches it.
5. **Some keywords can't serve at launch.** 21 of 39 keywords are "Low search volume". That includes all 11 Område keywords, so Område and its city pages cannot serve. "strålkastarpolering stockholm" in Polering is also affected.
6. **Auto-apply "Improve your responsive search ads" is ON.** It can change RSA text that currently matches the JSON exactly.
7. **The negatives "led", "köpa" and "mekonomen"** may block some buyer searches. This is my judgment, not a spec difference.
8. **Still pending review:** business name, logo, price asset and 6 of the 7 images. Approval of the ads themselves is hidden while the campaign is paused/pending.

## 3. Could not check

- **Ad and asset approval:** every row shows "Not eligible" with only the paused/pending reasons. Approval will only show once the campaign is enabled and its start date arrives.
- **Keyword recommendations 11–35:** I read only page "1-10 of 35".
- **AI Max search-term matching:** no such control appears while AI Max is off.
- **Languages:** the settings drawer has no Languages row. The spec expects none.
- **The draft:** I could not see what "Drafts in progress: 1" contains.
- **The pending reviews:** their outcome isn't known yet.
- **Detail settings of three conversion actions** (I did not open their pages; a last navigation toward the conversions page was sent just as the browser connection dropped, and nothing from it was read):
  - "Samtal från webbplats": the ≥ 60 s and 400 kr settings.
  - "Klick på telefonnummer": the action type behind the "Call from Ads" source, and its 1 kr value.
  - "Bokning (webb)": its value setting.
- **Whether the booking event fires:** that needs a real completed booking.
- **The "1 - 42 of 42" footer for Problem, Polering and Besiktning:** I didn't capture it. Their headline and description diffs did complete.
- **Billing / payment page:** not opened. I only read "Account: Active".
