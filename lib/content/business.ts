import type { ClusterDoc, ClusterFaq } from "@/lib/content/types";

/**
 * /foretag: strålkastarpolering for car dealers, rental firms, taxi and
 * service fleets. The owner gave no volume prices, so the page has no figures:
 * one price for the whole fleet, as a quote. Not in CLUSTER_SLUGS (it has its
 * own route with the quote form); this doc feeds its metadata and JSON-LD
 * through the same builder as the cluster pages.
 */

export const BUSINESS_PATH = "foretag";
export const BUSINESS_PUBLISHED = "2026-12-07";

export const BUSINESS_TITLE = "Strålkastarpolering för företag – ett pris för hela flottan";
export const BUSINESS_DESCRIPTION =
  "För bilhandlare, biluthyrare, taxibolag och servicebilar i Stockholms län. Vi polerar strålkastarna där bilarna står, flera bilar per besök. Begär offert.";
export const BUSINESS_H1 = "Strålkastarpolering för företag";

export const BUSINESS_FAQS: ClusterFaq[] = [
  {
    question: "Vad kostar det för flera bilar?",
    answer:
      "Ni får ett pris för hela flottan i en offert. Priset beror på hur många bilar det gäller och hur glasen ser ut. Skicka formuläret eller ring, så tar vi fram ett pris.",
  },
  {
    question: "Kommer ni till oss?",
    answer:
      "Ja. Vi polerar där bilarna står i Stockholms län, till exempel på er parkering. Bilarna behöver inte köras till en verkstad.",
  },
  {
    question: "Kan ni ta flera bilar på samma besök?",
    answer:
      "Ja. Skriv hur många bilar det gäller och var de står, så planerar vi besöket efter det.",
  },
  {
    question: "Vad ingår i jobbet?",
    answer:
      "Samma jobb som för privatpersoner: våtslipning, polering och UV-keramiskt skydd på båda strålkastarna. Vill ni skydda glasen mot stenskott kan vi också lägga PPF-folie. Skriv det i meddelandet, så kommer det med i offerten.",
  },
  {
    question: "Hjälper polering inför besiktningen?",
    answer:
      "Sitter felet i glasets yta, alltså gula eller matta glas som ger svagare ljus, tar poleringen bort orsaken. Sprickor, fukt på insidan och felinställning fixar polering inte.",
    href: "/stralkastare-besiktning",
    linkLabel: "Strålkastare och besiktning",
  },
];

/** For buildClusterStructuredData and buildPageMetadata (kind "other": WebPage, breadcrumb, FAQ). */
export const BUSINESS_DOC: ClusterDoc = {
  slug: BUSINESS_PATH,
  kind: "other",
  title: BUSINESS_TITLE,
  description: BUSINESS_DESCRIPTION,
  h1: BUSINESS_H1,
  lead: "Vi kommer till er, polerar strålkastarna på flera bilar under samma besök och ger er ett pris för hela flottan.",
  sections: [],
  faqs: BUSINESS_FAQS,
  related: [],
  publishedAt: BUSINESS_PUBLISHED,
  updatedAt: BUSINESS_PUBLISHED,
};
