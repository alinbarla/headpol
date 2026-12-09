import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Footer } from "@/components/layout/Footer";
import { JsonLd } from "@/components/seo/JsonLd";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { PhoneCallButton } from "@/components/analytics/PhoneCallLink";
import { PageCallbackButton } from "@/components/booking/PageCta";
import { BusinessQuoteForm } from "@/components/content/BusinessQuoteForm";
import { GoogleReviews } from "@/components/reviews/GoogleReviews";
import { CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import {
  BUSINESS_DESCRIPTION,
  BUSINESS_DOC,
  BUSINESS_FAQS,
  BUSINESS_H1,
  BUSINESS_PATH,
  BUSINESS_TITLE,
} from "@/lib/content/business";
import { routing, type Locale } from "@/lib/i18n";
import { SITE_URL, buildPageMetadata, localeUrl } from "@/lib/seo";
import { buildClusterStructuredData } from "@/lib/structuredData";

export function generateStaticParams() {
  // Swedish only, like the cluster pages; /en/foretag is a 404.
  return [{ locale: "sv" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "sv") return { robots: { index: false, follow: false } };
  return buildPageMetadata({
    locale: "sv",
    path: BUSINESS_PATH,
    title: BUSINESS_TITLE,
    description: BUSINESS_DESCRIPTION,
    absoluteTitle: true,
  });
}

/** WebPage + breadcrumb + FAQ like every cluster page, plus the B2B service. */
function structuredData(): Record<string, unknown> {
  const base = buildClusterStructuredData(BUSINESS_DOC);
  const url = localeUrl("sv", BUSINESS_PATH);
  const graph = Array.isArray(base["@graph"]) ? (base["@graph"] as Record<string, unknown>[]) : [];
  return {
    ...base,
    "@graph": [
      ...graph,
      {
        "@type": "Service",
        "@id": `${url}#service`,
        serviceType: "Strålkastarpolering för företag",
        name: BUSINESS_H1,
        description: BUSINESS_DESCRIPTION,
        provider: { "@id": `${SITE_URL}/#localbusiness` },
        audience: { "@type": "BusinessAudience" },
        areaServed: { "@type": "AdministrativeArea", name: "Stockholms län" },
        url,
      },
    ],
  };
}

const AUDIENCES = [
  {
    title: "Bilhandlare",
    body: "Klara strålkastare inför försäljning. Gula och matta glas syns tydligt på annonsbilderna.",
  },
  {
    title: "Biluthyrning och bilpooler",
    body: "Ta flera bilar på en gång när de står inne, i stället för en i taget.",
  },
  {
    title: "Taxi- och transportbolag",
    body: "Bilar som kör mycket i mörker. Matta glas sprider ljuset och gör det svagare.",
  },
  {
    title: "Servicebilar och firmabilar",
    body: "Hela vagnparken under samma besök, där bilarna ändå står.",
  },
];

const STEPS = [
  {
    title: "Skicka en förfrågan",
    body: "Berätta hur många bilar det gäller och var de står, i formuläret eller på telefon.",
  },
  {
    title: "Få ett pris för hela flottan",
    body: "Teo tar fram en offert med ett pris för alla bilarna. Ni bestämmer om ni vill gå vidare.",
  },
  {
    title: "Vi kommer till er",
    body: "Vi polerar flera bilar under samma besök, där bilarna står. Ingen bil behöver köras till en verkstad.",
  },
];

export default async function BusinessPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale) || locale !== "sv") notFound();
  setRequestLocale(locale);
  const tContact = await getTranslations({ locale, namespace: "contact" });

  return (
    <>
      <JsonLd data={structuredData()} />
      <SiteHeader />
      <main id="content" className="pt-24 pb-20 sm:pt-28 sm:pb-28">
        <Container>
          <nav aria-label="Brödsmulor" className="text-sm text-text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="transition-colors hover:text-beam">
                  Strålkastarpolering
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li className="text-text-secondary">{BUSINESS_H1}</li>
            </ol>
          </nav>

          <h1 className="headline-display mt-6 max-w-4xl text-3xl font-bold text-text-primary sm:text-4xl lg:text-5xl">
            {BUSINESS_H1}
          </h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-secondary">
            För bilhandlare, biluthyrare, taxibolag och företag med servicebilar. Vi kommer till er, polerar
            strålkastarna på flera bilar under samma besök och ger er ett pris för hela flottan.
          </p>
          <ul className="mt-6 grid max-w-3xl gap-2 text-sm text-text-secondary sm:grid-cols-3">
            {["Ett pris för hela flottan", "Vi kommer till er", "Flera bilar samma besök"].map((item) => (
              <li key={item} className="flex gap-2">
                <span className="text-beam" aria-hidden="true">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="#offert">Begär offert</Button>
            <PageCallbackButton variant="outline" />
            <PhoneCallButton variant="outline">Ring {CONTACT_PHONE_DISPLAY}</PhoneCallButton>
          </div>
        </Container>

        <Container className="mt-16 sm:mt-24">
          <section aria-labelledby="audiences-heading">
            <h2
              id="audiences-heading"
              className="headline-display max-w-2xl text-2xl font-bold text-text-primary sm:text-3xl"
            >
              För företag med flera bilar
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((item) => (
                <li key={item.title} className="rounded-2xl border border-white/10 bg-void-elevated p-5">
                  <h3 className="font-semibold text-text-primary">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">{item.body}</p>
                </li>
              ))}
            </ul>
          </section>
        </Container>

        <Container className="mt-16 sm:mt-24">
          <section aria-labelledby="steps-heading">
            <h2 id="steps-heading" className="headline-display text-2xl font-bold text-text-primary sm:text-3xl">
              Så går det till
            </h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="border-l-2 border-beam/60 pl-5">
                  <p className="text-sm font-semibold text-beam">{index + 1}</p>
                  <p className="mt-1 font-semibold text-text-primary">{step.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-text-secondary">{step.body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 max-w-3xl text-sm leading-relaxed text-text-secondary">
              Jobbet är detsamma som för privatpersoner: våtslipning, polering och UV-keramiskt skydd på båda
              strålkastarna. Vill ni skydda glasen mot stenskott kan vi också lägga{" "}
              <Link href="/ppf" className="font-semibold text-beam hover:underline">
                PPF-folie
              </Link>
              . Vi åker till {tContact("area")}.
            </p>
          </section>
        </Container>

        <Container className="mt-16 sm:mt-24">
          <section
            id="offert"
            aria-labelledby="offert-heading"
            className="section-anchor grid gap-10 lg:grid-cols-[0.75fr_1.25fr]"
          >
            <div>
              <h2 id="offert-heading" className="headline-display text-3xl font-bold text-text-primary sm:text-4xl">
                Begär offert
              </h2>
              <p className="mt-4 text-text-secondary">
                Fyll i formuläret, så hör Teo av sig med ett pris för hela flottan. Skriv gärna var bilarna står och
                vilka modeller det gäller.
              </p>
              <p className="mt-4 text-sm text-text-muted">
                Hellre per telefon? Ring {CONTACT_PHONE_DISPLAY}.
              </p>
            </div>
            <BusinessQuoteForm />
          </section>
        </Container>

        <Container className="mt-16 sm:mt-24">
          <section aria-labelledby="google-reviews-heading">
            <GoogleReviews />
          </section>
        </Container>

        <Container className="mt-16 sm:mt-24">
          <section aria-labelledby="faq-heading" className="max-w-3xl">
            <h2 id="faq-heading" className="headline-display text-2xl font-bold text-text-primary sm:text-3xl">
              Vanliga frågor från företag
            </h2>
            <div className="mt-6 divide-y divide-white/10 border-y border-white/10">
              {BUSINESS_FAQS.map((item) => (
                <details key={item.question} className="group py-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left">
                    <h3 className="headline-display text-lg font-semibold text-text-primary">{item.question}</h3>
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-beam"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <div className="pb-5 pr-10 text-sm leading-relaxed text-text-secondary">
                    <p>{item.answer}</p>
                    {item.href && item.linkLabel ? (
                      <p className="mt-2">
                        <Link href={item.href} className="font-semibold text-beam hover:underline">
                          {item.linkLabel}
                        </Link>
                      </p>
                    ) : null}
                  </div>
                </details>
              ))}
            </div>
          </section>
        </Container>
      </main>
      <Footer />
    </>
  );
}
