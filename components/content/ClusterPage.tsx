import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Footer } from "@/components/layout/Footer";
import { PriceCards } from "@/components/content/PriceCards";
import { ResultCompareDynamic } from "@/components/reviews/ResultCompareDynamic";
import { LiveReviewRating } from "@/components/reviews/LiveReviewRating";
import { JsonLd } from "@/components/seo/JsonLd";
import { PhoneCallButton } from "@/components/analytics/PhoneCallLink";
import { BookingPickerDynamic } from "@/components/booking/BookingPickerDynamic";
import { PageCtaButton, PageCtaLink } from "@/components/booking/PageCta";
import { Container } from "@/components/ui/Container";
import type { ClusterDoc } from "@/lib/content/types";
import { isAdLandingSlug } from "@/lib/content/slugs";
import { CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import { bookingUrl, PRODUCTS, type ProductId } from "@/lib/products";
import { PpfYoutubeEmbed } from "@/components/media/PpfYoutubeEmbed";
import { SendPhotoButton } from "@/components/chat/SendPhotoButton";

function ctaBookingHref(kind: ClusterDoc["kind"]): string {
  const byKind: Partial<Record<ClusterDoc["kind"], ProductId>> = {
    "service-polering": "polering",
    "service-ppf": "ppf",
    "service-combo": "polering-ppf",
  };
  const id = byKind[kind];
  return id ? bookingUrl(id) : "/#booking";
}

export async function ClusterPage({
  page,
  jsonLd,
}: {
  page: ClusterDoc;
  jsonLd: Record<string, unknown>;
}) {
  const t = await getTranslations({ locale: "sv", namespace: "cluster" });
  // Ad landing pages carry the booking form; their booking links stay on the page.
  const bookingOnPage = isAdLandingSlug(page.slug);

  return (
    <>
      <JsonLd data={jsonLd} />
      <SiteHeader />
      <main id="content" className="pt-24 pb-20 sm:pt-28 sm:pb-28">
        <Container>
          <nav aria-label="Brödsmulor" className="text-sm text-text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="transition-colors hover:text-beam">
                  {t("homeCrumb")}
                </Link>
              </li>
              {page.kind === "location" && page.locationName !== "Stockholm" && (
                <>
                  <li aria-hidden="true">/</li>
                  <li>
                    <Link
                      href="/stralkastarpolering-stockholm"
                      className="transition-colors hover:text-beam"
                    >
                      Stockholm
                    </Link>
                  </li>
                </>
              )}
              <li aria-hidden="true">/</li>
              <li className="text-text-secondary">
                {page.locationName ?? page.h1}
              </li>
            </ol>
          </nav>

          <h1 className="headline-display mt-6 max-w-4xl text-3xl font-bold text-text-primary sm:text-4xl lg:text-5xl">
            {page.h1}
          </h1>
          <LiveReviewRating namespace="cluster" />
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-secondary">
            {page.lead}
          </p>

          {page.kind === "location" && !page.offerStrip ? (
            // The first screen answers what an assistant or a searcher asks
            // first: price, where, how long, when you pay, guarantee.
            <aside
              className="mt-6 max-w-3xl rounded-2xl border border-beam/25 bg-beam/5 p-5"
              aria-label={t("factsLabel")}
            >
              <ul className="grid gap-2 text-sm text-text-secondary sm:grid-cols-2">
                {[
                  t("factPrice", {
                    price: Math.round(PRODUCTS.polering.priceOre / 100),
                  }),
                  t("factMobile"),
                  t("factTime"),
                  t("factPayAfter"),
                  t("factGuarantee"),
                ].map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="text-beam" aria-hidden="true">
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-3">
                <PageCtaButton
                  href={ctaBookingHref(page.kind)}
                  bookingOnPage={bookingOnPage}
                >
                  {t("ctaBook")}
                </PageCtaButton>
                <PhoneCallButton variant="outline">
                  {t("ctaCall")} · {CONTACT_PHONE_DISPLAY}
                </PhoneCallButton>
              </div>
            </aside>
          ) : null}

          {page.notice ? (
            <aside
              className="mt-6 max-w-3xl rounded-2xl border border-pulse/40 bg-pulse/10 p-5 sm:p-6"
              aria-labelledby="page-notice-heading"
            >
              <h2
                id="page-notice-heading"
                className="headline-display text-lg font-bold text-text-primary sm:text-xl"
              >
                {page.notice.heading}
              </h2>
              {page.notice.body.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 48)}
                  className="mt-2 text-sm leading-relaxed text-text-secondary sm:text-base"
                >
                  {paragraph}
                </p>
              ))}
            </aside>
          ) : null}

          {page.offerStrip ? (
            <aside
              className="mt-8 max-w-3xl rounded-2xl border border-beam/25 bg-beam/5 p-5 sm:p-6"
              aria-label={t("offerStripLabel")}
            >
              <p className="text-lg font-semibold text-text-primary sm:text-xl">
                {page.offerStrip.priceLine}
              </p>
              <p className="mt-1 text-sm text-text-secondary">
                {page.offerStrip.proofLine}
              </p>
              {page.offerStrip.bullets.length > 0 ? (
                <ul className="mt-4 grid gap-2 text-sm text-text-secondary sm:grid-cols-3">
                  {page.offerStrip.bullets.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="text-beam" aria-hidden="true">
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-3">
                <PageCtaButton
                  href={page.offerStrip.primaryHref}
                  bookingOnPage={bookingOnPage}
                >
                  {page.offerStrip.primaryCta}
                </PageCtaButton>
                {page.offerStrip.secondaryHref &&
                page.offerStrip.secondaryCta ? (
                  <PageCtaButton
                    href={page.offerStrip.secondaryHref}
                    bookingOnPage={bookingOnPage}
                    variant="outline"
                  >
                    {page.offerStrip.secondaryCta}
                  </PageCtaButton>
                ) : null}
                {page.offerStrip.tertiaryHref?.startsWith("tel:") &&
                page.offerStrip.tertiaryCta ? (
                  <PhoneCallButton variant="outline">
                    {page.offerStrip.tertiaryCta}
                  </PhoneCallButton>
                ) : page.offerStrip.tertiaryHref &&
                  page.offerStrip.tertiaryCta ? (
                  <PageCtaButton
                    href={page.offerStrip.tertiaryHref}
                    bookingOnPage={bookingOnPage}
                    variant="outline"
                  >
                    {page.offerStrip.tertiaryCta}
                  </PageCtaButton>
                ) : null}
              </div>
            </aside>
          ) : null}

          {page.photoPrompt ? (
            <aside
              className="mt-4 flex max-w-3xl flex-col gap-4 rounded-2xl border border-white/10 bg-void-elevated p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
              aria-labelledby="page-photo-heading"
            >
              <div>
                <h2
                  id="page-photo-heading"
                  className="headline-display text-lg font-bold text-text-primary"
                >
                  {page.photoPrompt.heading}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                  {page.photoPrompt.body}
                </p>
              </div>
              <SendPhotoButton
                label={page.photoPrompt.label}
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/80 bg-transparent px-6 py-3 font-display text-sm font-semibold text-white transition-colors hover:border-beam hover:bg-beam hover:text-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beam"
              />
            </aside>
          ) : null}

          {page.fitCheck ? (
            <section className="mt-10 max-w-4xl" aria-labelledby="page-fit-heading">
              <h2
                id="page-fit-heading"
                className="headline-display text-xl font-bold text-text-primary sm:text-2xl"
              >
                {page.fitCheck.heading}
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-beam/25 bg-beam/5 p-5">
                  <h3 className="font-semibold text-text-primary">
                    {page.fitCheck.fixesTitle}
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-text-secondary">
                    {page.fitCheck.fixes.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="text-beam" aria-hidden="true">
                          ✓
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-white/10 bg-void-elevated p-5">
                  <h3 className="font-semibold text-text-primary">
                    {page.fitCheck.notFixesTitle}
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-text-secondary">
                    {page.fitCheck.notFixes.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="text-text-muted" aria-hidden="true">
                          ✕
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {page.fitCheck.note ? (
                <p className="mt-4 max-w-3xl text-sm leading-relaxed text-text-muted">
                  {page.fitCheck.note}
                </p>
              ) : null}
            </section>
          ) : null}

          {page.kind === "service-ppf" ? (
            <div className="mt-10 max-w-4xl">
              <h2 className="headline-display text-xl font-bold text-text-primary sm:text-2xl">
                {t("videoTitle")}
              </h2>
              <p className="mt-2 mb-5 max-w-2xl text-sm leading-relaxed text-text-secondary sm:text-base">
                {t("videoLead")}
              </p>
              <PpfYoutubeEmbed
                id="video"
                priority
                autoPlay
                caption={t("videoCaption")}
                watchLabel={t("videoWatch")}
                mutedLabel={t("videoMuted")}
              />
            </div>
          ) : null}

          {page.kind === "location" || page.compareSlider ? (
            <div className="mt-10 max-w-4xl">
              <div className="mb-5 max-w-2xl">
                <h2 className="headline-display text-xl font-bold text-text-primary sm:text-2xl">
                  {t("compareTitle")}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary sm:text-base">
                  {t("compareLead")}
                </p>
              </div>
              <ResultCompareDynamic priority />
            </div>
          ) : null}

          {page.priceTiers && page.priceTiers.length > 0 ? (
            <PriceCards tiers={page.priceTiers} bookingOnPage={bookingOnPage} />
          ) : null}

          {!page.priceTiers &&
          page.images &&
          page.images.length > 0 &&
          page.kind !== "location" ? (
            <div className="mt-10 max-w-4xl">
              {(page.compareSlider || page.offerStrip) && (
                <h2 className="headline-display mb-5 text-xl font-bold text-text-primary sm:text-2xl">
                  {t("processTitle")}
                </h2>
              )}
              <ul className="grid gap-6 sm:grid-cols-2">
                {page.images.map((image) => (
                  <li
                    key={image.src}
                    className="overflow-hidden rounded-2xl border border-white/10"
                  >
                    <Image
                      src={image.src}
                      alt={image.alt}
                      width={1200}
                      height={800}
                      className="h-auto w-full object-cover"
                      sizes="(max-width: 640px) 100vw, 560px"
                    />
                    {image.caption && (
                      <p className="px-4 py-3 text-sm text-text-muted">
                        {image.caption}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {page.priceTiers && page.priceTiers.length > 0 ? (
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {page.sections.map((section) => (
                <section
                  key={section.heading}
                  className="rounded-[28px] border border-white/10 bg-void-elevated p-7 sm:p-8"
                >
                  <h2 className="headline-display text-2xl font-bold text-text-primary">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph.slice(0, 48)}
                      className="mt-4 text-sm leading-relaxed text-text-secondary"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {section.heading === "Betalning" ? (
                    <p className="mt-4">
                      <Link
                        href="/villkor"
                        className="text-sm font-semibold text-beam hover:underline"
                      >
                        Villkor och avbokning
                      </Link>
                    </p>
                  ) : null}
                  {section.href && section.linkLabel ? (
                    <p className="mt-4">
                      <PageCtaLink
                        href={section.href}
                        bookingOnPage={bookingOnPage}
                        className="text-sm font-semibold text-beam hover:underline"
                      >
                        {section.linkLabel}
                      </PageCtaLink>
                    </p>
                  ) : null}
                </section>
              ))}
            </div>
          ) : (
            <div className="legal-prose mt-12 max-w-3xl">
              {page.sections.map((section) => (
                <section key={section.heading}>
                  <h2>{section.heading}</h2>
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                  ))}
                  {section.bullets && (
                    <ul>
                      {section.bullets.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {section.href && section.linkLabel ? (
                    <p>
                      <PageCtaLink
                        href={section.href}
                        bookingOnPage={bookingOnPage}
                        className="font-semibold text-beam hover:underline"
                      >
                        {section.linkLabel}
                      </PageCtaLink>
                    </p>
                  ) : null}
                </section>
              ))}
            </div>
          )}

          {page.sources && page.sources.length > 0 ? (
            <aside className="mt-10 max-w-3xl border-t border-white/10 pt-6" aria-labelledby="page-sources-heading">
              <h2 id="page-sources-heading" className="text-sm font-semibold text-text-primary">
                Källor
              </h2>
              <ul className="mt-2 space-y-1 text-sm text-text-muted">
                {page.sources.map((source) => (
                  <li key={source.href}>
                    <a
                      href={source.href}
                      rel="noopener"
                      className="underline-offset-4 transition-colors hover:text-beam hover:underline"
                    >
                      {source.label}
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
          ) : null}
        </Container>

        {bookingOnPage ? (
          <BookingPickerDynamic
            defaultService={
              page.slug === "ppf" ? "ppf" : page.slug === "polering-ppf" ? "polering-ppf" : undefined
            }
          />
        ) : null}

        <Container>
          {page.faqs && page.faqs.length > 0 && (
            <section className="mt-16 max-w-3xl">
              <h2 className="headline-display text-2xl font-bold text-text-primary sm:text-3xl">
                {t("faqTitle")}
              </h2>
              <div className="mt-6 divide-y divide-white/10 border-y border-white/10">
                {page.faqs.map((item) => (
                  <details key={item.question} className="group py-2">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left">
                      <h3 className="headline-display text-lg font-semibold text-text-primary">
                        {item.question}
                      </h3>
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
                          <PageCtaLink
                            href={item.href}
                            bookingOnPage={bookingOnPage}
                            className="font-semibold text-beam hover:underline"
                          >
                            {item.linkLabel}
                          </PageCtaLink>
                        </p>
                      ) : null}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          {page.intentLinks && page.intentLinks.length > 0 ? (
            <section className="mt-16 max-w-3xl">
              <h2 className="headline-display text-2xl font-bold text-text-primary">
                {t("intentTitle")}
              </h2>
              <ul className="mt-6 grid gap-4 sm:grid-cols-3">
                {page.intentLinks.map((item) => (
                  <li key={item.href}>
                    <PageCtaLink
                      href={item.href}
                      bookingOnPage={bookingOnPage}
                      className="flex h-full flex-col rounded-2xl border border-white/10 bg-void-elevated p-5 transition-colors hover:border-beam/40"
                    >
                      <span className="font-semibold text-text-primary">
                        {item.label}
                      </span>
                      <span className="mt-2 text-sm leading-relaxed text-text-secondary">
                        {item.description}
                      </span>
                    </PageCtaLink>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {page.related.length > 0 && (
            <section className="mt-16 max-w-3xl">
              <h2 className="headline-display text-2xl font-bold text-text-primary">
                {t("relatedTitle")}
              </h2>
              <ul className="mt-4 flex flex-wrap gap-3">
                {page.related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/${item.slug}`}
                      className="inline-flex rounded-full border border-beam/25 bg-beam/5 px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:border-beam hover:text-beam"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <aside className="mt-16 max-w-3xl rounded-2xl border border-beam/20 bg-beam/5 p-6 sm:p-8">
            <h2 className="headline-display text-2xl font-bold text-text-primary">
              {t("ctaTitle")}
            </h2>
            <p className="mt-3 text-text-secondary">{t("ctaBody")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <PageCtaButton
                href={ctaBookingHref(page.kind)}
                bookingOnPage={bookingOnPage}
              >
                {t("ctaBook")}
              </PageCtaButton>
              <PhoneCallButton variant="outline">
                {t("ctaCall")} · {CONTACT_PHONE_DISPLAY}
              </PhoneCallButton>
            </div>
          </aside>
        </Container>
      </main>
      <Footer bookingOnPage={bookingOnPage} />
    </>
  );
}
