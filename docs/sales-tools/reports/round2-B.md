# Round 2, agent B: besiktning page + business page

Date: 2026-12-07. Status: done. Nothing committed, no migration applied, no dev server, no `next build`,
no production records.

## Files

Created

- `supabase/migrations/202612080102_business_leads.sql`: business columns on `callback_requests`
  (`company`, `email`, `fleet_size`, `message`), source check widened to `'business'`, "business rows
  need a company" check, index `(source, created_at desc)`. Idempotent, RLS/revoke restated, no data changes.
- `lib/callbacks/business.ts`: pure validation for the business form (shared by form and route).
- `lib/callbacks/business.test.ts`: `node --test` table tests (9 tests).
- `lib/callbacks/http.ts`: `originAllowed`, `cleanPage`, `NO_STORE`, moved out of `/api/callback` so both routes share them.
- `app/api/callback/business/route.ts`: POST for the /foretag form.
- `lib/content/business.ts`: /foretag copy constants, FAQs and a `ClusterDoc` for metadata/JSON-LD.
- `components/content/BusinessQuoteForm.tsx`: the quote form (client).
- `app/[locale]/foretag/page.tsx`: the business page.

Changed

- `lib/content/guides.ts`: `stralkastare-besiktning` rewritten (same slug, still in `AD_LANDING_SLUGS`, booking
  form stays on the page). Prices now come from `lib/products.ts` via `formatOre` (`POLERING_PRICE`, `COMBO_PRICE`).
- `lib/content/types.ts`: optional `notice`, `fitCheck`, `photoPrompt`, `sources` on `ClusterDoc`.
- `components/content/ClusterPage.tsx`: renders those four blocks (only pages that set them change; today only besiktning).
  Imports `SendPhotoButton` from `@/components/chat/SendPhotoButton` exactly per the shared contract.
- `lib/callbacks/store.ts`: `CallbackSource` incl. `business`; optional business fields on `CallbackRow`;
  `createBusinessRequest`, `findRecentOpenBusinessByPhone`; filter `business`; list/get fall back to the old
  columns if migration 0102 isn't applied yet; the "Ring mig upp" insert still returns only the old columns.
- `lib/callbacks/notify.ts`: `notifyBusinessRequest` (push "Business request: <company>", owner email). Same hourly caps.
- `app/api/callback/route.ts`: uses `lib/callbacks/http.ts`; still accepts only `site`/`chat` (business can't be set by the client).
- `app/admin/callbacks/page.tsx`: "Business" filter, violet Business badge + company name, Fleet / Email (mailto) /
  Message rows instead of "When", source "Business page (/foretag)", page intro mentions business requests.
- `app/sitemap.ts`: `/foretag` (priority 0.6).
- `lib/content/hubs.ts`: "Offert för företag" in the related links of /priser and "För företag" in /om-oss, so
  /foretag has in-content links besides the footer (seo-pro: no page linked only from the footer).
- `components/layout/Footer.tsx`: "För företag" link after Presentkort.
- Not changed: `components/layout/SiteHeader.tsx` (its labels come from `messages/`, which B doesn't own, and the
  header already has six items; no natural spot), `components/booking/PageCta.tsx` (not needed).

## What the pages say and why

### /stralkastare-besiktning ("Underkänd på besiktningen?")

Ad group Besiktning (`docs/google-ads-search-build.json`) sends "strålkastare besiktning", "anmärkning
strålkastare", "grumliga/matta strålkastare besiktning", "strålkastare underkänd besiktning" here, with
headlines "Strålkastare inför besiktning" and "Matta glas inför besiktningen?". The page now serves both
the failed-inspection visitor and the pre-inspection one. Search Console shows almost no organic traffic
(1 impression since September, query "fukt i strålkastare besiktning"), so the ad match mattered most; the
fukt query got its own FAQ.

- Title: "Strålkastare och besiktning: underkänd? Polering 899 kr/par" (old prefix kept). H1: "Underkänd på
  besiktningen för strålkastarna?". Description covers underkänd/anmärkning, protocol, price.
- Lead: halvljus is the most common inspection remark (Transportstyrelsen), we polish where the car is;
  same for people inspecting soon.
- Deadline callout (red-ish box, right under the lead): only when the protocol says efterkontroll (bedömning 2):
  normally one month, one week after more than two failed inspections in a row, last day on your protocol,
  körförbud if missed. Tied to "Står det efterkontroll på protokollet?" so 2x readers aren't misled.
- Offer strip: "Polering 899 kr/par · vi kommer till dig", "Välj tid för polering" (scrolls to the on-page
  booking form), "Ring mig upp" (auto-added next to the primary CTA by `PageCtaButton`), "Ring 076-344 11 68".
- Photo prompt: "Osäker på om polering räcker?" + `SendPhotoButton` (default label "Skicka en bild till Lumi");
  says the photo is optional and Teo looks at it. No time promised.
- "Det här fixar polering, och det här gör den inte": fixes yellow/matt/grumliga lenses, weak/scattered light
  when the cause is the outer surface, fine scratches; doesn't fix cracks, moisture inside, wrong aim, broken
  bulb/electrics, damaged reflector. Note: we can't promise the inspector's verdict.
- Sections: what is checked (inspector looks at lens + reflector, feels the mounting, measures colour,
  brightness, shape and aim) with the relevant defects and their grades from the control programme; what 2 and
  2x mean (efterkontroll at an inspection company or an accredited workshop that sends a certificate; 2x needs
  fixing but no return, unless five or more 2x or the same 2x is still there next time); "Kan gula eller matta
  glas ge anmärkning?" (the programme doesn't name yellow lenses; it judges the light and damaged glass);
  how the job works (45–60 min, UV-keramiskt skydd, pay afterwards); polishing doesn't change aim; pre-inspection checklist.
- FAQ: deadline, will it pass (no promise), moisture, price (polering + combo from the catalog), photo first.
- "Källor" list with the three official links below the sections.
- Removed as unverified: "vanlig orsak till anmärkning", "Lätt gulnade glas brukar inte ge anmärkning",
  "räcker polering i de flesta fall", "I de flesta fall ja", "det finns ofta lediga tider samma vecka" and the
  hard-coded opening hours (the page points at the on-page calendar instead).

### /foretag

For bilhandlare, biluthyrning/bilpooler, taxi/transport, service and company cars. No figures anywhere.

- H1 "Strålkastarpolering för företag"; three ticks: ett pris för hela flottan, vi kommer till er, flera bilar
  samma besök. CTAs: "Begär offert" (jumps to the form), "Ring mig upp", "Ring 076-344 11 68".
- Who it's for (four cards), how it works (request → one quote for the whole fleet → we come and do several cars
  in one visit), what's included (same job as private customers, PPF optional), service area from `contact.area`.
- Form "Begär offert": Företag, Kontaktperson, Telefon, E-post, Antal bilar (1–10 000), Meddelande (optional,
  1500 chars), honeypot, `data-no-track`, "Ni förbinder er inte till något", privacy line linking
  `/integritetspolicy` ("Förfrågan raderas efter tolv månader", true: `pruneOldCallbacks`). Thank-you text says
  Teo gets back with a quote, no time.
- FAQ: price (quote, depends on number of cars and lens condition), we come to you, several cars per visit,
  what's included, besiktning (links to the besiktning page).
- Metadata via `buildPageMetadata`; JSON-LD via `buildClusterStructuredData` (WebPage, BreadcrumbList, FAQPage,
  Organization, WebSite, as every cluster page) plus a `Service` node with `audience: BusinessAudience`,
  `provider` = the site's `#localbusiness`.

### Backend

`POST /api/callback/business`: same-origin, JSON only, 8 kB body cap, zod shape, honeypot (fake success),
`validateBusiness` + `normalizeSwedishPhone`, per-IP limit shared with "Ring mig upp" (5 an hour across both
forms, same table), 30-min double-tap guard per phone **for business rows only**, insert with `source='business'`
set on the server, then (after the response) push + owner email. Nothing is emailed to the visitor.
Field errors come back as `{ error: { code: <field>, message } }` and the form shows them next to the field.

## Sources (checked 2026-12-07)

- Transportstyrelsen, Kontrollbesiktning:
  https://www.transportstyrelsen.se/sv/vagtrafik/fordon/fordonsbesiktning/kontrollbesiktning/
  (fetched with curl, verbatim): efterkontroll "inom en viss tid", körförbud if not done in time, accredited
  workshop alternative with a certificate, körförbud at inspection for dangerous defects.
- TSFS 2017:54 om kontrollbesiktning, consolidated through TSFS 2026:1:
  https://www.transportstyrelsen.se/TSFS/TSFS%202017_54k.pdf
  - 3 kap. 1–2 §§: bedömning 3 = körförbud, bedömning 2 = föreläggande (efterkontroll).
  - 3 kap. 4–6 §§: 2x is an enkel brist; five or more 2x, or the same 2x remaining from the last inspection, gives a föreläggande.
  - 4 kap. 1 §: föreläggandetiden is one month; one week if the vehicle failed more than two inspections in a row.
  - 5 kap. 2 §: the protocol shows that the vehicle failed and, for 2, the time to return.
  - Bilaga 1 (Kontrollprogram – bil, släp), 7.1.x Huvudstrålkastare: visual check of lens and reflector, mounting
    by feel, measuring instrument for colour, brightness, shape and aim; grades: påtagligt svagt ljus 2, glas/reflektor
    påtagligt skadad 2x, vattenfylld strålkastare = glas/reflektor påtagligt skadad, påtagligt felaktig ljusbild 2x,
    bländande ljus 2, nedvinkling för stor 2x, halvljus en sida ur funktion 2x / båda 2.
- Transportstyrelsen press release 2025-04-09, "Halvljus – vanligaste felet vid besiktning":
  https://www.transportstyrelsen.se/sv/om-oss/pressrum/nyhetsarkiv/2025/halvljus--vanligaste-felet-vid-besiktning/
  (defective halvljus is the most common remark on passenger cars, 287 442 in 2024).

Left out because no primary source confirmed it: whether you may drive before the efterkontroll, when the month
starts counting, the efterkontroll fee, any "two months" figure (only in third-party guides; the two months in
TSFS 2024:33 is about workshop certificates, not the owner's deadline), and anything saying yellow lenses
themselves are a listed defect.

## What I tested

- `node --test lib/callbacks/business.test.ts`: 9/9 pass (cleaning, required fields, too-long message refused
  not cut, emails, fleet parsing, control characters, shared phone rule).
- `npx tsc --noEmit --incremental false`: clean (whole project, with A's `SendPhotoButton.tsx` present).
- `npx eslint` on all 17 files I created or changed: clean.
- Business email rule rejects `? & % / =` and spaces (safe in the admin `mailto:` link), accepts å/ä/ö domains; covered by the tests.
- seo-pro on-page check by reading the code (its crawler needs a running site, which the rules forbid): titles 59 and
  59 characters, descriptions 155 and 154; one H1 per page; canonical from `buildPageMetadata` (`localeUrl("sv", path)`);
  JSON-LD from the shared builder (WebPage, BreadcrumbList, FAQPage matching the visible FAQ; /foretag adds a Service);
  /foretag is in the sitemap, footer, /priser and /om-oss related links; besiktning keeps its URL, slug and ad-landing
  booking form. Run `seo.py audit --site https://stralkastarpolering.se` after deploy for measured numbers.
- Read-only check on production: the source check constraint is named `callback_requests_source_check`
  (the migration drops and re-adds it by that name).
- Not done (standing rules): no dev server, no `next build`, no request against a running app, no migration applied.

## Requests for the lead

1. **Apply `202612080102_business_leads.sql` before deploying.** Without it /foretag submissions fail
   (500, the visitor is told to call) and the admin "Business" filter is empty; "Ring mig upp" and the other
   Callbacks views keep working (they fall back to the old columns).
2. **Lumi's knowledge** (`lib/chat/knowledge.ts`, agent A / lead), add under a new heading:

   ```
   ## Besiktning
   - Sidan /stralkastare-besiktning förklarar vad besiktningen kontrollerar på strålkastarna och vad polering fixar.
   - Står det efterkontroll på protokollet (bedömning 2) är tiden normalt en månad, en vecka om bilen har underkänts vid fler än två kontrollbesiktningar i följd. Sista dagen står på protokollet. Görs efterkontrollen inte i tid får bilen körförbud (Transportstyrelsen). 2x är en enkel brist: den ska åtgärdas men kräver ingen efterkontroll, om det inte är fem eller fler eller samma brist finns kvar vid nästa besiktning.
   - Polering hjälper när felet sitter i glasets yta: gula, matta eller grumliga glas som ger svagt eller utspritt ljus. Polering hjälper inte mot sprickor, imma eller vatten på insidan, felinställning, trasig lampa eller skadad reflektor.
   - Lova aldrig att bilen går igenom efterkontrollen. Är besökaren osäker: föreslå en bild på strålkastarna (frivilligt).
   - Säg inget om besiktningsregler utöver det här; hänvisa till protokollet eller Transportstyrelsen.

   ## Företagskunder
   - Bilhandlare, biluthyrare, taxibolag och företag med servicebilar: sidan /foretag. Vi kommer till företaget och polerar flera bilar under samma besök.
   - Det finns inga fasta företagspriser. Företaget får ett pris för hela flottan i en offert. Nämn inga siffror och ingen rabatt.
   - Hänvisa till formuläret "Begär offert" på /foretag, eller "Ring mig upp" / telefon. Lova aldrig när Teo hör av sig.
   ```
3. **Privacy page** (`app/[locale]/integritetspolicy/page.tsx`): the retention paragraph already covers
   "Förfrågningar om uppringning raderas efter tolv månader". Suggested additions (the legal basis copies the
   existing uppringning line in "Varför vi behandlar dem"):
   - In "Varför vi behandlar dem", after the uppringning item: "För att ta fram en offert och kontakta ditt företag
     när du har begärt offert på sidan För företag. Vi sparar företagets namn, kontaktpersonens namn,
     telefonnummer, e-post, antal bilar och ditt meddelande. Rättslig grund: berättigat intresse, och åtgärder
     innan ett avtal ingås."
   - Retention sentence: change to "Förfrågningar om uppringning och offertförfrågningar från företag raderas
     efter tolv månader."
   - English section: "Business quote requests from /foretag (company, contact name, phone, email, number of
     cars, message) are kept to prepare and send a quote and are deleted after twelve months."
4. **Admin dashboard** (`app/admin/page.tsx`, "Call back" card): business rows show "— · date" in the sub-line.
   Suggest: when `callback.source === "business"`, show `Business: ${callback.company}` and the fleet size instead of
   `whenLabelEn(...)`.
5. **Header** (`components/layout/SiteHeader.tsx` + `messages/*.json`): not added. If you want it, add a
   `nav.business` = "För företag" message and an item `{ href: "/foretag", label: t("business") }`; the footer link exists.
6. Optional: `messages/sv.json` `cluster.ctaBody` hard-codes "899 kr/par, 1899 kr/par, 2599 kr/par"; it should be
   built from `lib/products.ts` (not in my files).
7. Google Ads (owner/lead decision, no change made): the Besiktning sitelink "Matta glas ger anmärkning" is a
   stronger claim than the page now makes (the programme judges the light, not the yellow colour); consider
   "Svagt ljus? Vi polerar på plats". The ad headlines "Strålkastare inför besiktning" and "Matta glas inför
   besiktningen?" now land on the H1 "Underkänd på besiktningen för strålkastarna?"; the lead, the checklist
   "Inför besiktningen" and the fit check still answer the pre-inspection visitor, but an ad headline like
   "Underkänd på strålkastarna?" would match better.
8. `/llms.txt` (`lib/llmsTxt.ts`): it lists cluster pages only, so /foretag (and /presentkort) are missing. Add
   under "## Information": `link("Strålkastarpolering för företag", localeUrl("sv", "foretag"), "Offert med ett pris
   för hela flottan för bilhandlare, biluthyrare, taxibolag och servicebilar.")`.
9. `SendPhotoButton` works before the chat has loaded: `LazyChatWidget.tsx` listens for `spc:open` and loads the
   widget on a photo event (checked, A's file). Nothing needed unless A changes that.

## Known risks

- Deploying before migration 0102: /foretag form returns 500 (visitor sees "Något gick fel… ring"), admin
  Business filter empty. Everything else falls back.
- Per-IP limit is shared with "Ring mig upp" (same table): a visitor who used both forms 5 times in an hour is
  refused. Same double-tap rule: a second business request from the same phone within 30 min while the first is
  still New is answered OK but not stored (the first one is in the inbox).
- Other pages still carry older, softer besiktning claims I didn't touch (out of scope): `hubs.ts` FAQ "Kraftigt
  gulnade eller matta glas är en vanlig anmärkning … de flesta går igenom", `guides.ts` "gula-stralkastare"
  ("kan också ge anmärkning vid besiktningen") and "polera-stralkastare-kit" ("räcker polering i de flesta fall").
  Worth aligning with the besiktning page in a later round.
- The deadline rule can change; the page cites TSFS 2017:54 as consolidated through TSFS 2026:1. Re-check if
  Transportstyrelsen amends 4 kap.
- `formatOre` prints "899 kr" with a non-breaking space in titles; harmless, but the title differs by one
  character type from the old hard-coded "899 kr".
- The page claims "Ett par tar normalt 45–60 minuter", "betala efter jobbet" and "vi säger till innan vi börjar
  om polering inte hjälper", all taken from existing site copy, not re-verified with the owner.
