import Link from "next/link";
import {
  ArrowLeftIcon,
  CalendarClockIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  GiftIcon,
  HashIcon,
  TagIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  ReceiptIcon,
  SparklesIcon,
  UserIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PhoneCallButton } from "@/components/analytics/PhoneCallLink";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import type { BookingConfirmation } from "@/lib/bookingConfirmation";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  formatBookingDate,
  formatOre,
  parseDateKey,
} from "@/lib/booking";

type Props = {
  locale: string;
  confirmation: BookingConfirmation | null;
  /** A gift card code came with the booking but could not be used. */
  giftCodeNotApplied?: boolean;
};

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

export async function BookingConfirmationView({
  locale,
  confirmation,
  giftCodeNotApplied = false,
}: Props) {
  const t = await getTranslations({ locale, namespace: "bookingConfirmation" });
  const steps = t.raw("nextSteps") as Array<{
    title: string;
    description: string;
  }>;

  const payLater = confirmation?.payLater === true;
  const discountOre = confirmation?.discountOre ?? 0;
  const hasGift = discountOre > 0;
  const slotDiscountOre = confirmation?.slotDiscountOre ?? 0;
  const hasDeal = slotDiscountOre > 0;
  // A pay-after-the-job booking is as settled as a paid one.
  const paid = confirmation?.paid === true || payLater;

  const title = !confirmation
    ? t("titleMissing")
    : paid
      ? firstName(confirmation.name)
        ? t("titlePaid", { name: firstName(confirmation.name) })
        : t("titlePaidGeneric")
      : t("titlePending");

  const lead = !confirmation
    ? t("leadMissing")
    : payLater
      ? t("leadBooked", { email: confirmation.email })
      : paid
      ? t("leadPaid", { email: confirmation.email })
      : t("leadPending", { email: confirmation.email });

  return (
    <main className="relative overflow-hidden py-16 sm:py-24">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(255,243,38,0.12),transparent_65%)]"
        aria-hidden="true"
      />

      <Container className="relative max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-text-secondary transition-colors hover:text-beam"
        >
          <ArrowLeftIcon className="size-4" />
          {t("back")}
        </Link>

        <div className="mt-8 flex items-start gap-4">
          <StatusMark paid={paid} missing={!confirmation} />
          <div>
            {confirmation ? (
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  paid ? "text-success" : "text-beam"
                }`}
              >
                {payLater
                  ? t("badgeBooked")
                  : paid
                    ? t("badgePaid")
                    : t("badgePending")}
              </p>
            ) : null}
            <h1 className="headline-display mt-2 text-3xl font-bold text-text-primary sm:text-5xl">
              {title}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
              {lead}
            </p>
          </div>
        </div>

        {confirmation ? (
          <section
            className="glass-panel mt-10 rounded-3xl p-6 sm:p-8"
            aria-labelledby="booking-details-heading"
          >
            <h2
              id="booking-details-heading"
              className="text-sm font-semibold uppercase tracking-wider text-beam"
            >
              {t("detailsTitle")}
            </h2>

            <dl className="mt-6 divide-y divide-white/10">
              <Detail
                icon={SparklesIcon}
                label={t("serviceLabel")}
                value={
                  confirmation.serviceId === "ppf"
                    ? t("serviceValuePpf")
                    : confirmation.serviceId === "polering-ppf"
                      ? t("serviceValueCombo")
                      : t("serviceValuePolering")
                }
              />
              <Detail
                icon={CalendarClockIcon}
                label={t("whenLabel")}
                value={`${formatBookingDate(parseDateKey(confirmation.date), locale)} · ${confirmation.time}`}
                hint={t("durationNote")}
              />
              <Detail
                icon={MapPinIcon}
                label={t("whereLabel")}
                value={confirmation.address}
              />
              <Detail
                icon={UserIcon}
                label={t("contactLabel")}
                value={[
                  confirmation.name,
                  confirmation.email,
                  confirmation.phone,
                ]
                  .filter(Boolean)
                  .join("\n")}
                hint={t("contactNote")}
              />
              <Detail
                icon={ReceiptIcon}
                label={
                  payLater
                    ? t("payAfterLabel")
                    : paid
                      ? t("paidLabel")
                      : t("pendingAmountLabel")
                }
                value={formatOre(confirmation.amountOre)}
                strikeValue={
                  // Struck through: the service's own price, which the card
                  // came off (a gift card bought with the job is not part of it).
                  (hasGift || hasDeal) && confirmation.amountOre < confirmation.productPriceOre
                    ? formatOre(confirmation.productPriceOre)
                    : undefined
                }
                hint={
                  // With a gift card the VAT split depends on how the card is
                  // booked, so the page doesn't print a VAT figure for it.
                  hasGift
                    ? t(payLater ? "payAfterNoteGift" : "giftNoVatNote")
                    : t(payLater ? "payAfterNote" : "vatNote", {
                        vat: formatOre(Math.round(confirmation.amountOre * 0.2)),
                      })
                }
                emphasize
              />
              {hasDeal ? (
                <Detail
                  icon={TagIcon}
                  label={t("dealLabel")}
                  value={`−${formatOre(slotDiscountOre)}`}
                  hint={t("dealHint")}
                />
              ) : null}
              {hasGift ? (
                <Detail
                  icon={GiftIcon}
                  label={t("giftLabel")}
                  value={
                    confirmation.giftCode
                      ? `${confirmation.giftCode} · −${formatOre(discountOre)}`
                      : `−${formatOre(discountOre)}`
                  }
                  hint={t("giftHint")}
                />
              ) : null}
              <Detail
                icon={HashIcon}
                label={t("referenceLabel")}
                value={confirmation.reference}
              />
            </dl>
          </section>
        ) : null}

        {confirmation && giftCodeNotApplied ? (
          <div
            role="status"
            className="mt-6 flex gap-3 rounded-2xl border border-beam/30 bg-beam/5 px-5 py-4 text-sm text-text-secondary"
          >
            <GiftIcon className="mt-0.5 size-5 shrink-0 text-beam" aria-hidden="true" />
            <p>
              {t("giftNotApplied", { phone: CONTACT_PHONE_DISPLAY })}
            </p>
          </div>
        ) : null}

        {paid ? (
          <section className="mt-8" aria-labelledby="next-heading">
            <h2
              id="next-heading"
              className="headline-display text-2xl font-bold text-text-primary"
            >
              {t("nextTitle")}
            </h2>
            <ol className="mt-5 grid gap-3">
              {(payLater
                ? (t.raw("nextStepsPayLater") as typeof steps)
                : steps
              ).map((step, index) => (
                <li
                  key={step.title}
                  className="flex gap-4 rounded-2xl border border-white/5 bg-void-elevated px-4 py-4"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-beam/15 text-sm font-bold text-beam">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-text-primary">
                      {step.title}
                    </p>
                    <p className="mt-1 text-sm text-text-secondary">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section className="mt-8 rounded-3xl border border-white/5 bg-void-elevated p-6 sm:p-8">
          <h2 className="headline-display text-xl font-bold text-text-primary">
            {t("changeTitle")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary">
            {t("changeBody", {
              phone: CONTACT_PHONE_DISPLAY,
              email: CONTACT_EMAIL,
            })}
          </p>
          <p className="mt-2 text-sm">
            <Link
              href="/villkor"
              className="text-beam underline-offset-2 hover:underline"
            >
              {t("termsLink")}
            </Link>
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <PhoneCallButton className="sm:flex-1">
              <PhoneIcon className="mr-2 size-4" />
              {t("callCta", { phone: CONTACT_PHONE_DISPLAY })}
            </PhoneCallButton>
            <Button
              href={`mailto:${CONTACT_EMAIL}`}
              variant="outline"
              className="sm:flex-1"
            >
              <MailIcon className="mr-2 size-4" />
              {CONTACT_EMAIL}
            </Button>
          </div>
          <Button
            href="/"
            variant="ghost"
            className="mt-3 w-full text-text-secondary"
          >
            {t("homeCta")}
          </Button>
        </section>
      </Container>
    </main>
  );
}

function StatusMark({
  paid,
  missing,
}: {
  paid: boolean;
  missing: boolean;
}) {
  const Icon = missing
    ? CircleAlertIcon
    : paid
      ? CircleCheckIcon
      : CalendarClockIcon;
  const tone = missing
    ? "bg-pulse/15 text-pulse-hot"
    : paid
      ? "bg-success/15 text-success"
      : "bg-beam/15 text-beam";

  return (
    <span
      className={`flex size-12 shrink-0 items-center justify-center rounded-full sm:size-14 ${tone}`}
      aria-hidden="true"
    >
      <Icon className="size-6 sm:size-7" />
    </span>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
  hint,
  strikeValue,
  emphasize = false,
}: {
  icon: typeof SparklesIcon;
  label: string;
  value: string;
  hint?: string;
  /** The price before a discount, shown struck through before the value. */
  strikeValue?: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex gap-4 py-4 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 size-5 shrink-0 text-beam" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wider text-text-muted">
          {label}
        </dt>
        <dd
          className={`mt-1 whitespace-pre-line ${
            emphasize
              ? "headline-display text-2xl font-bold text-beam"
              : "text-base font-medium text-text-primary"
          }`}
        >
          {strikeValue ? (
            <s className="mr-2 text-base font-medium text-text-muted">
              <span className="sr-only">Ordinarie pris </span>
              {strikeValue}
              <span className="sr-only">, nu </span>
            </s>
          ) : null}
          {value}
        </dd>
        {hint ? (
          <p className="mt-1 text-xs text-text-muted">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}
