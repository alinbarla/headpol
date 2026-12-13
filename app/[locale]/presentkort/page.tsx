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
import { GiftCardCodeBox } from "@/components/booking/GiftCardCodeBox";
import { GiftCardRequestForm } from "@/components/booking/GiftCardRequestForm";
import { GoogleReviews } from "@/components/reviews/GoogleReviews";
import { CONTACT_PHONE_DISPLAY, formatOre } from "@/lib/booking";
import { getGiftCardSettings, type GiftCardSettings } from "@/lib/giftcards/settings";
import { routing, type Locale } from "@/lib/i18n";
import { PRODUCTS } from "@/lib/products";
import { BRAND, SITE_URL, buildPageMetadata, localeUrl } from "@/lib/seo";

const PATH = "presentkort";
const TITLE = "Presentkort på strålkastarpolering i Stockholm";
const DESCRIPTION =
  "Ge bort klara strålkastare. Presentkort från 100 kr för polering eller PPF, utfört hos mottagaren i Stockholms län. Ingen betalning online.";
const PUBLISHED = "2026-12-07";

// Christmas season: 1–24 December, Stockholm time. The page revalidates every
// hour, so the Christmas wording goes away by itself after Christmas Eve.
const CHRISTMAS_TITLE = "Julklapp: presentkort på strålkastarpolering i Stockholm";
const CHRISTMAS_DESCRIPTION =
  "Julklapp till någon med bil? Presentkort från 100 kr för polering eller PPF, utfört hos mottagaren i Stockholms län. Mejlas som PDF. Ingen betalning online.";

function isChristmasSeason(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Stockholm",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return month === 12 && day <= 24;
}

// The amounts and validity come from the owner's settings (admin → Gift
// cards). The page stays static and picks up a change within the hour.
export const revalidate = 3600;

export function generateStaticParams() {
  // Swedish only, like the cluster pages; /en/presentkort is a 404.
  return [{ locale: "sv" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const christmas = isChristmasSeason();
  return buildPageMetadata({
    locale,
    path: PATH,
    title: christmas ? CHRISTMAS_TITLE : TITLE,
    description: christmas ? CHRISTMAS_DESCRIPTION : DESCRIPTION,
    absoluteTitle: true,
  });
}

/** "6 månader", "12 månader", "24 månader" from a number of days. */
function validityText(days: number): string {
  const months = Math.round(days / 30.44);
  if (months < 1) return `${days} dagar`;
  return months === 1 ? "1 månad" : `${months} månader`;
}

function kr(ore: number): string {
  return formatOre(ore);
}

type Faq = { question: string; answer: string };

function buildFaqs(settings: GiftCardSettings, area: string): Faq[] {
  const faqs: Faq[] = [
    {
      question: "Hur länge gäller presentkortet?",
      answer: [
        `Ett köpt presentkort gäller i ${validityText(settings.paidValidDays)} från att det skickas.`,
        settings.giveawayEnabled
          ? `Ett Ge bort-kort gäller i ${validityText(settings.giveawayValidDays)}.`
          : null,
        settings.rewardEnabled ? `Ett Tack-kort gäller i ${validityText(settings.rewardValidDays)}.` : null,
        "Datumet står på kortet.",
      ]
        .filter(Boolean)
        .join(" "),
    },
    {
      question: "Vilka tjänster kan presentkortet användas till?",
      answer: `Alla: polering (${PRODUCTS.polering.priceLabel}), PPF-folie (${PRODUCTS.ppf.priceLabel}) och polering + PPF (${PRODUCTS["polering-ppf"].priceLabel}) per par. Värdet dras av från priset när du bokar.`,
    },
    {
      question: "Var gäller presentkortet?",
      answer: `Vi kommer hem till mottagaren och gör jobbet på plats. Vi åker till ${area}.`,
    },
    {
      question: "Vad händer om kortet är värt mer än jobbet?",
      answer: "Det som blir över finns kvar på kortet och kan användas på en senare bokning, så länge kortet gäller.",
    },
    {
      question: "Kan jag använda flera presentkort på samma bokning?",
      answer: `Nej, en kod per bokning. Har du flera kort, ring ${CONTACT_PHONE_DISPLAY} så löser vi det.`,
    },
    {
      question: "Vad händer om jag avbokar?",
      answer: "Presentkortet blir ledigt igen och kan användas när du bokar en ny tid.",
    },
    {
      question: "Kan jag få pengarna tillbaka?",
      answer: "Nej, presentkort byts inte mot kontanter, utom när lagen kräver det. Läs mer i våra villkor.",
    },
  ];
  if (settings.giveawayEnabled) {
    faqs.splice(4, 0, {
      question: "Vem kan använda ett Ge bort-kort?",
      answer:
        "Den som inte har anlitat oss tidigare. Den som fick kortet efter sitt eget jobb kan inte använda det själv, det är till för att ge bort.",
    });
  }
  return faqs;
}

function structuredData(faqs: Faq[], christmas: boolean): Record<string, unknown> {
  const url = localeUrl("sv", PATH);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: christmas ? CHRISTMAS_TITLE : TITLE,
        description: christmas ? CHRISTMAS_DESCRIPTION : DESCRIPTION,
        inLanguage: "sv-SE",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#localbusiness` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        datePublished: PUBLISHED,
        dateModified: PUBLISHED,
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: BRAND, item: localeUrl("sv") },
          { "@type": "ListItem", position: 2, name: "Presentkort", item: url },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        inLanguage: "sv-SE",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };
}

export default async function GiftCardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale) || locale !== "sv") notFound();
  setRequestLocale(locale);

  const [settings, tContact] = await Promise.all([
    getGiftCardSettings(),
    getTranslations({ locale, namespace: "contact" }),
  ]);
  const area = tContact("area");
  const faqs = buildFaqs(settings, area);
  const give = kr(settings.giveawayValueOre);
  const get = kr(settings.rewardValueOre);
  const christmas = isChristmasSeason();
  const loop = settings.giveawayEnabled;
  const reward = loop && settings.rewardEnabled;

  return (
    <>
      <JsonLd data={structuredData(faqs, christmas)} />
      <SiteHeader />
      <main id="content" className="overflow-hidden pt-24 pb-20 sm:pt-28 sm:pb-28">
        <Container>
          <nav aria-label="Brödsmulor" className="text-sm text-text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="transition-colors hover:text-beam">
                  {BRAND}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li className="text-text-secondary">Presentkort</li>
            </ol>
          </nav>

          {/* Hero: the card itself is the picture. */}
          <div className="mt-6 grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              {christmas ? (
                <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-beam">
                  Julklapp till någon med bil
                </p>
              ) : null}
              <h1 className="headline-display max-w-2xl text-4xl font-bold text-text-primary sm:text-5xl lg:text-6xl">
                Ge bort klara strålkastare
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-text-secondary">
                Ett presentkort på strålkastarpolering eller PPF-folie. Vi kommer hem till den som får
                kortet, gör jobbet på plats och drar av värdet från priset. Inget betalas online.
                {christmas
                  ? " När kortet är betalt mejlar vi det som PDF, så du kan skriva ut det och lägga det under granen."
                  : null}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="#bestall">Beställ presentkort</Button>
                <Button href="#kod" variant="outline">
                  Har du fått ett presentkort?
                </Button>
              </div>
            </div>
            <GiftCardArt valueLabel={kr(PRODUCTS.polering.priceOre)} validity={validityText(settings.paidValidDays)} />
          </div>
        </Container>

        {/* The QR code on every card lands here: the code box comes first. */}
        <Container className="mt-20 sm:mt-24">
          <section
            id="kod"
            aria-labelledby="kod-heading"
            className="section-anchor glass-panel grid gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-[0.8fr_1.2fr]"
          >
            <div>
              <h2 id="kod-heading" className="headline-display text-3xl font-bold text-text-primary">
                Har du fått ett presentkort?
              </h2>
              <p className="mt-3 text-text-secondary">
                Skriv in koden från kortet, eller skanna QR-koden. Sedan bokar du som vanligt och värdet
                dras av från priset. Resten betalar du när jobbet är klart.
              </p>
            </div>
            <GiftCardCodeBox />
          </section>
        </Container>

        <Container className="mt-20 sm:mt-28">
          <section aria-labelledby="ways-heading">
            <h2 id="ways-heading" className="headline-display max-w-2xl text-3xl font-bold text-text-primary sm:text-4xl">
              Så får du ett presentkort
            </h2>
            <div className="mt-10 grid gap-10 border-t border-white/10 pt-10 md:grid-cols-3 md:gap-8">
              {loop ? (
                <article>
                  <p className="headline-display text-4xl font-bold text-beam">{give}</p>
                  <h3 className="mt-3 text-lg font-semibold text-text-primary">Efter ditt eget jobb</h3>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                    När vi har gjort ditt jobb får du ett Ge bort-kort på {give} i mejlet. Ge det till en vän
                    som behöver klarare strålkastare.
                  </p>
                </article>
              ) : null}
              <article>
                <p className="headline-display text-4xl font-bold text-beam">100–20 000 kr</p>
                <h3 className="mt-3 text-lg font-semibold text-text-primary">Köp ett när vi är hos dig</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  Säg till Teo när vi är hos dig, så läggs presentkortet på ditt jobb och du betalar allt
                  efteråt. Du kan också{" "}
                  <span className="whitespace-nowrap">ringa {CONTACT_PHONE_DISPLAY}</span>.
                </p>
              </article>
              <article>
                <p className="headline-display text-4xl font-bold text-beam">Här på sidan</p>
                <h3 className="mt-3 text-lg font-semibold text-text-primary">Beställ med formuläret</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  Välj belopp och skriv en hälsning. Teo hör av sig om betalningen, och när kortet är betalt
                  mejlar vi det som PDF.{" "}
                  <a href="#bestall" className="font-semibold text-beam hover:underline">
                    Till formuläret
                  </a>
                </p>
              </article>
            </div>
          </section>
        </Container>

        {loop ? (
          <Container className="mt-20 sm:mt-28">
            <section
              aria-labelledby="loop-heading"
              className="rounded-3xl border border-beam/25 bg-beam/5 p-6 sm:p-10"
            >
              <h2 id="loop-heading" className="headline-display text-3xl font-bold text-text-primary sm:text-4xl">
                {reward ? `Ge ${give}, få ${get}` : `Ge ${give} till en vän`}
              </h2>
              <p className="mt-3 max-w-2xl text-text-secondary">
                {reward
                  ? "Både du som ger och vännen som får kortet tjänar på det."
                  : `Vännen betalar ${give} mindre för sitt första jobb.`}
              </p>
              <ol className="mt-8 grid gap-6 md:grid-cols-3">
                <li className="border-l-2 border-beam/60 pl-5">
                  <p className="text-sm font-semibold text-beam">1</p>
                  <p className="mt-1 font-semibold text-text-primary">Du ger bort kortet</p>
                  <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                    Efter ditt jobb mejlar vi ett Ge bort-kort på {give}. Skicka koden eller PDF:en till en vän.
                  </p>
                </li>
                <li className="border-l-2 border-beam/60 pl-5">
                  <p className="text-sm font-semibold text-beam">2</p>
                  <p className="mt-1 font-semibold text-text-primary">Vännen får {give} rabatt</p>
                  <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                    Vännen skriver koden när hen bokar och betalar {give} mindre. Gäller den som inte har anlitat
                    oss tidigare.
                  </p>
                </li>
                <li className="border-l-2 border-beam/60 pl-5">
                  <p className="text-sm font-semibold text-beam">3</p>
                  <p className="mt-1 font-semibold text-text-primary">
                    {reward ? `Du får ${get} tillbaka` : "Vännen kan ge vidare"}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                    {reward
                      ? `När vännens jobb är klart får du ett Tack-kort på ${get}. Använd det till PPF-folie på dina nypolerade strålkastare, till familjens andra bil eller ge det vidare. Vännen får sitt eget Ge bort-kort.`
                      : "När vännens jobb är klart får hen ett eget Ge bort-kort att ge till någon annan."}
                  </p>
                </li>
              </ol>
            </section>
          </Container>
        ) : null}

        <Container className="mt-20 sm:mt-28">
          <div className="grid gap-12 lg:grid-cols-2">
            <section aria-labelledby="use-heading">
              <h2 id="use-heading" className="headline-display text-3xl font-bold text-text-primary">
                Så använder du koden
              </h2>
              <ol className="mt-6 space-y-4">
                {[
                  "Välj tjänst, datum och tid i bokningen.",
                  "Tryck på Har du ett presentkort?, skriv koden SP-XXXX-XXXX och tryck Använd.",
                  "Det nya priset syns direkt. Värdet dras när jobbet är klart, och resten betalar du efteråt.",
                ].map((step, index) => (
                  <li key={step} className="flex gap-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-beam/15 text-sm font-bold text-beam">
                      {index + 1}
                    </span>
                    <p className="pt-1 text-text-secondary">{step}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-sm text-text-muted">
                Hellre per telefon? Ring {CONTACT_PHONE_DISPLAY} och läs upp koden när du bokar.
              </p>
            </section>
            <section aria-labelledby="valid-heading">
              <h2 id="valid-heading" className="headline-display text-3xl font-bold text-text-primary">
                Så länge gäller korten
              </h2>
              <dl className="mt-6 divide-y divide-white/10 border-y border-white/10">
                <div className="flex items-baseline justify-between gap-4 py-4">
                  <dt className="text-text-secondary">Köpt presentkort</dt>
                  <dd className="font-semibold text-text-primary">{validityText(settings.paidValidDays)}</dd>
                </div>
                {settings.giveawayEnabled ? (
                  <div className="flex items-baseline justify-between gap-4 py-4">
                    <dt className="text-text-secondary">Ge bort-kort</dt>
                    <dd className="font-semibold text-text-primary">{validityText(settings.giveawayValidDays)}</dd>
                  </div>
                ) : null}
                {reward ? (
                  <div className="flex items-baseline justify-between gap-4 py-4">
                    <dt className="text-text-secondary">Tack-kort</dt>
                    <dd className="font-semibold text-text-primary">{validityText(settings.rewardValidDays)}</dd>
                  </div>
                ) : null}
              </dl>
              <p className="mt-4 text-sm text-text-muted">
                Det som blir över finns kvar på kortet. En kod per bokning.{" "}
                <Link href="/villkor" className="text-beam hover:underline">
                  Villkor för presentkort
                </Link>
              </p>
            </section>
          </div>
        </Container>

        <Container className="mt-20 sm:mt-28">
          <section
            id="bestall"
            aria-labelledby="bestall-heading"
            className="section-anchor grid gap-10 lg:grid-cols-[0.75fr_1.25fr]"
          >
            <div>
              <h2 id="bestall-heading" className="headline-display text-3xl font-bold text-text-primary sm:text-4xl">
                Beställ presentkort
              </h2>
              <p className="mt-4 text-text-secondary">
                Inget betalas här. Teo hör av sig om betalningen, med Swish eller kontant. När kortet är betalt
                mejlar vi det till dig som PDF med kod och QR-kod, klart att skriva ut eller skicka vidare.
              </p>
              <p className="mt-4 text-sm text-text-muted">
                Ska kortet täcka ett helt jobb? Välj priset för tjänsten. Polering kostar{" "}
                {PRODUCTS.polering.priceLabel}, PPF-folie {PRODUCTS.ppf.priceLabel} och paketet{" "}
                {PRODUCTS["polering-ppf"].priceLabel} per par.
              </p>
            </div>
            <GiftCardRequestForm />
          </section>
        </Container>

        <Container className="mt-20 sm:mt-28">
          <section aria-labelledby="google-reviews-heading">
            <GoogleReviews />
          </section>
        </Container>

        <Container className="mt-20 sm:mt-28">
          <section aria-labelledby="faq-heading" className="max-w-3xl">
            <h2 id="faq-heading" className="headline-display text-3xl font-bold text-text-primary">
              Vanliga frågor om presentkort
            </h2>
            <div className="mt-6 divide-y divide-white/10 border-y border-white/10">
              {faqs.map((item) => (
                <details key={item.question} className="group py-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left">
                    <h3 className="headline-display text-lg font-semibold text-text-primary">{item.question}</h3>
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-beam transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-5 pr-10 text-sm leading-relaxed text-text-secondary">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>

          <aside className="mt-16 max-w-3xl rounded-2xl border border-beam/20 bg-beam/5 p-6 sm:p-8">
            <h2 className="headline-display text-2xl font-bold text-text-primary">Vill du hellre prata med oss?</h2>
            <p className="mt-3 text-text-secondary">
              Ring Teo så ordnar han presentkortet, eller boka en egen tid för dina strålkastare.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <PhoneCallButton>Ring {CONTACT_PHONE_DISPLAY}</PhoneCallButton>
              <Button href="/#booking" variant="outline">
                Boka tid
              </Button>
            </div>
          </aside>
        </Container>
      </main>
      <Footer />
    </>
  );
}

/**
 * The card as a picture, drawn like the PDF Teo emails: dark card, beam
 * yellow, the value large, the code in a yellow box. Decorative: the page
 * text says everything it shows.
 */
function GiftCardArt({ valueLabel, validity }: { valueLabel: string; validity: string }) {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden="true">
      <div className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(255,243,38,0.16),transparent)]" />
      <div className="relative aspect-[85.6/54] w-full rotate-[-4deg] overflow-hidden rounded-[22px] border border-white/10 bg-[#141414] p-[6%] shadow-[0_30px_80px_rgba(0,0,0,0.6)] motion-reduce:rotate-0">
        {/* Two headlight beams across the card. */}
        <div className="absolute -left-1/4 top-[18%] h-[38%] w-[150%] rotate-[-9deg] bg-[linear-gradient(90deg,rgba(255,243,38,0.22),rgba(255,243,38,0)_70%)] blur-[2px]" />
        <div className="absolute -left-1/4 top-[52%] h-[22%] w-[140%] rotate-[-9deg] bg-[linear-gradient(90deg,rgba(255,243,38,0.12),rgba(255,243,38,0)_60%)] blur-[2px]" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <p className="headline-display text-[clamp(0.8rem,2.6vw,1.15rem)] font-bold text-beam">{BRAND}</p>
            <p className="text-[clamp(0.55rem,1.6vw,0.75rem)] font-semibold tracking-[0.3em] text-white/70">
              PRESENTKORT
            </p>
          </div>
          <p className="headline-display text-[clamp(2.4rem,9vw,4.5rem)] font-extrabold leading-none text-white">
            {valueLabel}
          </p>
          <div className="flex items-end justify-between gap-4">
            <span className="rounded-md bg-beam px-[0.6em] py-[0.3em] font-mono text-[clamp(0.65rem,2vw,0.95rem)] font-bold tracking-[0.12em] text-void">
              SP-••••-••••
            </span>
            <span className="text-right text-[clamp(0.55rem,1.6vw,0.75rem)] text-white/60">Gäller i {validity}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
