import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import { allClusterPages } from "@/lib/content/pages";
import type { ClusterDoc } from "@/lib/content/types";
import {
  BRAND,
  NAP,
  OPENING_HOURS,
  SERVICE_AREAS,
  localeUrl,
} from "@/lib/seo";

function link(title: string, url: string, description: string) {
  return `- [${title}](${url}): ${description}`;
}

function pageLink(page: ClusterDoc) {
  return link(page.h1, localeUrl("sv", page.slug), page.description);
}

function pagesOf(...kinds: ClusterDoc["kind"][]): ClusterDoc[] {
  return allClusterPages().filter((page) => kinds.includes(page.kind));
}

/**
 * Markdown for `/llms.txt` (https://llmstxt.org). Built from the same page
 * list as the sitemap so new cluster URLs show up automatically.
 */
export function buildLlmsTxt(): string {
  const services = pagesOf(
    "service-polering",
    "service-renovering",
    "service-ppf",
    "service-combo"
  );
  const info = pagesOf("other", "faq");
  const locations = pagesOf("location");

  const hours = `lör–sön ${OPENING_HOURS.saturday.opens}–${OPENING_HOURS.saturday.closes}, mån–fre ${OPENING_HOURS.weekdays.opens}–${OPENING_HOURS.weekdays.closes}`;

  return [
    `# ${BRAND}`,
    "",
    `> Mobil strålkastarpolering, PPF-folie och polering+PPF i ${NAP.addressLocality}. ${NAP.priceRange}/par och 12 månaders garanti. Vi kommer till kunden — ingen inlämningsverkstad.`,
    "",
    `${BRAND} är en mobil tjänst i ${NAP.addressRegion}. Vi våtslipar, polerar och lägger UV-keramiskt skydd på oxiderade plaststrålkastare, och kan lägga PPF-folie som extra skydd. Polering 899 kr/par, PPF 1899 kr/par, paketet 2599 kr/par. Ingen zonavgift inom ungefär 40 km från ${NAP.addressLocality}. Öppet ${hours}. Telefon ${CONTACT_PHONE_DISPLAY}, e-post ${CONTACT_EMAIL}. Områden: ${SERVICE_AREAS.join(", ")}.`,
    "",
    "## Startsida",
    "",
    link(
      `${BRAND}`,
      localeUrl("sv"),
      "Boka tid, priser, process och vanliga frågor."
    ),
    "",
    "## Tjänster",
    "",
    ...services.map(pageLink),
    "",
    "## Information",
    "",
    ...info.map(pageLink),
    link(
      "Strålkastarpolering för företag",
      localeUrl("sv", "foretag"),
      "Offert med ett pris för hela flottan för bilhandlare, biluthyrare, taxibolag och servicebilar."
    ),
    link(
      "Presentkort",
      localeUrl("sv", "presentkort"),
      "Presentkort på strålkastarpolering och PPF-folie. Inget betalas online; värdet dras av från priset."
    ),
    "",
    "## Områden",
    "",
    ...locations.map(pageLink),
    "",
    "## Optional",
    "",
    link(
      "Villkor och avbokning",
      localeUrl("sv", "villkor"),
      "Avbokning, ångerrätt, betalning och reklamationsregler."
    ),
    link(
      "Integritetspolicy",
      localeUrl("sv", "integritetspolicy"),
      "Hur personuppgifter hanteras vid bokning."
    ),
    "",
  ].join("\n");
}
