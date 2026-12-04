# Google Ads: Search campaign spec (account 526-863-6896)

Created 2026-12-04. The old account 186-123-3590 (cancelled) spent 1,010 kr on one
Performance Max campaign in Aug 2026: 680 clicks, 0 conversions. Nothing to reuse.

## Before any spend
1. Conversions in the new account:
   - **Bokning** (primary): fires on `/bokningsbekraftelse`. The site does not send a
     booking conversion yet; add it with the new AW id + label.
   - **Samtal från webbplats** (primary): phone_conversion_number 0763441168.
   - **Klick på telefonnummer** (secondary).
   - **Samtal från annons** (primary, call asset, calls ≥ 30 s).
2. Replace `AW-18409115873` (old account) in
   `components/analytics/GoogleAdsCallTracking.tsx` with the new id and labels.
3. Enhanced conversions on. Consent Mode v2 is already in `lib/analytics/consent.ts`.

## Campaign
- Name: `Sök | Strålkastarpolering | Stockholm`
- Search only (Search Partners off, Display off). Built **paused**.
- Location: Stockholms län, "Presence: people in or regularly in". Language: Swedish + English.
- Bidding: Maximize clicks, max CPC 20 kr. After 15–30 conversions → Maximize conversions → tCPA.
- Budget: owner decides (suggested 100–150 kr/day).
- Schedule: all days 06–22.

## Ad groups (phrase + exact)
| Ad group | Keywords | Final URL |
|---|---|---|
| Besiktning | strålkastare besiktning; anmärkning strålkastare; grumliga strålkastare besiktning; matta strålkastare besiktning; besiktning strålkastare gula | /stralkastare-besiktning |
| Polering | strålkastarpolering; polera strålkastare; polering strålkastare; strålkastarpolering stockholm; renovera strålkastare; strålkastarrenovering | /stralkastarpolering |
| Problem | gula strålkastare; gulnade strålkastare; matta strålkastare; grumliga strålkastare; suddiga strålkastare; strålkastare dålig ljusbild | /gula-stralkastare |
| Pris | strålkastarpolering pris; polera strålkastare pris; vad kostar strålkastarpolering; renovera strålkastare pris | /priser |
| Byta vs renovera | byta strålkastare pris; ny strålkastare pris; strålkastarglas byte | /byta-stralkastare-pris |
| Område | strålkastarpolering + solna / nacka / täby / huddinge / södertälje / sollentuna / järfälla / lidingö / haninge / tyresö | matching /stralkastarpolering-<ort> |

## Negative keywords (campaign level)
gör det själv, diy, själv, kit, satsen, tandkräm, biltema, jula, clas ohlson, mekonomen,
köpa, köp, pris kit, polermedel, polish, jobb, lediga jobb, utbildning, kurs, begagnad,
glödlampa, lampa, xenon, led lampa, h7, h4, gratis, youtube, video, film

## Responsive search ad (one per group, Besiktning example)
Headlines (≤30): Strålkastare inför besiktning · Klara besiktningen med klara glas ·
Strålkastarpolering 899 kr/par · Vi kommer till dig · Klart på cirka 1 timme ·
12 månaders garanti · 5,0 ★ på Google · Boka online på 1 minut · Mobil service i Stockholm ·
UV-skydd ingår · Gula glas blir klara igen · Slipp byta strålkastare
Descriptions (≤90): Matta eller gula glas ger anmärkning. Vi slipar, polerar och UV-skyddar
på plats hos dig. · Fast pris 899 kr per par, 12 månaders garanti. Boka tid online direkt. ·
Mobil strålkastarpolering i hela Stockholm. Ingen verkstad, du väntar hemma eller på jobbet.

## Assets
Sitelinks: Priser · Före/efter-bilder · Besiktning · Vanliga frågor. Callouts: Mobil service ·
12 mån garanti · UV-skydd ingår · Fast pris. Call 076-344 11 68. Location from Business
Profile. Price asset: Polering 899 kr/par. Images: before/after from the site.

## Weekly
Search terms → negatives; pause keywords with spend > 2× target CPA and 0 conversions;
move budget to the best ad groups.
