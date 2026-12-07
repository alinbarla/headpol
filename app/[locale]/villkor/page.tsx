import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/layout/LegalPage";
import { Footer } from "@/components/layout/Footer";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
} from "@/lib/booking";
import { routing, type Locale } from "@/lib/i18n";
import { BRAND, buildPageMetadata } from "@/lib/seo";
import { getGiftCardSettings, type GiftCardSettings } from "@/lib/giftcards/settings";

const UPDATED = "2026-12-07";

/** "6 månader" / "6 months" from a number of days (the owner's settings). */
function months(days: number, locale: "sv" | "en"): string {
  const count = Math.max(1, Math.round(days / 30.44));
  if (locale === "en") return count === 1 ? "1 month" : `${count} months`;
  return count === 1 ? "1 månad" : `${count} månader`;
}

function kronor(ore: number): string {
  return `${Math.round(ore / 100)} kr`;
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const sv = locale === "sv";

  return buildPageMetadata({
    locale,
    path: "villkor",
    title: sv ? "Villkor och avbokning" : "Terms and cancellation",
    description: sv
      ? `Bokningsvillkor, avbokningsregler och ångerrätt hos ${BRAND}.`
      : `Booking terms, cancellation rules and the right of withdrawal at ${BRAND}.`,
  });
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale)) notFound();
  setRequestLocale(locale);
  const settings = await getGiftCardSettings();

  return (
    <>
      {locale === "en" ? <TermsEn settings={settings} /> : <TermsSv settings={settings} />}
      <Footer />
    </>
  );
}

function TermsSv({ settings }: { settings: GiftCardSettings }) {
  return (
    <LegalPage
      locale="sv"
      title="Villkor och avbokning"
      updated={`Senast uppdaterad ${UPDATED}`}
    >
      <h2>Tjänsten</h2>
      <p>
        {BRAND} utför strålkastarpolering och PPF-folie på plats hos dig inom Stockholms län.
        Priserna vid bokning på webbplatsen är 899 kr för polering, 1899 kr för
        PPF-folie och 2599 kr för polering + PPF, per par strålkastare inklusive moms, om
        inget annat avtalats. Ett besök tar normalt omkring en timme.
      </p>

      <h2>Bokning</h2>
      <p>
        En bokning är bindande när du fått en bekräftelse via e-post. Vi behöver
        att bilen står tillgänglig utomhus på den adress du angett vid den
        bokade tiden.
      </p>

      <h2>Avbokning och ombokning</h2>
      <ul>
        <li>
          Avbokning eller ombokning senast 24 timmar före bokad tid är
          kostnadsfri.
        </li>
        <li>
          Vid avbokning senare än 24 timmar före besöket, eller om vi inte
          kommer åt bilen på plats, kan vi debitera halva priset för den
          bokade tiden.
        </li>
        <li>
          Om vi behöver flytta din tid, till exempel på grund av väder eller
          sjukdom, hör vi av oss så snart vi kan och erbjuder en ny tid eller
          att avboka utan kostnad.
        </li>
      </ul>
      <p>
        Avboka enklast genom att svara på bekräftelsemejlet eller ringa{" "}
        {CONTACT_PHONE_DISPLAY}.
      </p>

      <h2>Ångerrätt vid distansköp</h2>
      <p>
        När du bokar via webbplatsen har du enligt lagen om
        distansavtal och avtal utanför affärslokaler (2005:59) rätt att ångra
        köpet inom 14 dagar från det att avtalet ingicks.
      </p>
      <p>
        Om du vill att arbetet ska utföras före ångerfristens slut behöver du
        uttryckligen godkänna det, vilket du gör med kryssrutan i bokningsformuläret.
        Ångerrätten upphör när tjänsten är fullgjord. Om du ångrar dig efter att
        arbetet påbörjats men innan det är klart, får vi ta betalt för den del
        som redan utförts.
      </p>
      <p>
        Använd gärna Konsumentverkets standardformulär för att utöva ångerrätten,
        eller meddela oss på {CONTACT_EMAIL}.
      </p>

      <h2>Betalning</h2>
      <p>
        Du betalar ingenting när du bokar. Bokningen bekräftas direkt via
        e-post, och betalningen sker först efter att vi har utfört jobbet och du
        har sett resultatet. Alla priser är inklusive 25 % moms. Har du ett
        presentkort dras dess värde av från det du betalar.
      </p>

      <h2>Presentkort</h2>
      <ul>
        <li>
          Ett presentkort har en kod i formatet SP-XXXX-XXXX och kan användas
          på alla våra tjänster inom vårt område i Stockholms län. Värdet dras
          av från priset för jobbet.
        </li>
        <li>
          Köpta presentkort gäller i {months(settings.paidValidDays, "sv")}{" "}
          från att de skickas
          {settings.giveawayEnabled
            ? `, Ge bort-kort i ${months(settings.giveawayValidDays, "sv")}`
            : ""}
          {settings.rewardEnabled
            ? ` och Tack-kort i ${months(settings.rewardValidDays, "sv")}`
            : ""}
          . Sista giltighetsdag står på kortet.
        </li>
        <li>
          Är kortet värt mer än jobbet finns resten kvar på kortet så länge
          det gäller.
        </li>
        <li>
          En kod per bokning. Koden reserveras när du bokar och dras när
          jobbet är utfört. Avbokar du, eller blir besöket inte av, släpps
          presentkortet och kan användas igen.
        </li>
        {settings.giveawayEnabled ? (
          <li>
            Ett Ge bort-kort ({kronor(settings.giveawayValueOre)}) får du efter
            ditt eget jobb för att ge till någon annan. Det gäller bara för den
            som inte har anlitat oss tidigare och kan inte användas av den som
            fick det.
          </li>
        ) : null}
        {settings.rewardEnabled ? (
          <li>
            När en vän har använt ditt Ge bort-kort, eller ett presentkort du
            har köpt, och jobbet är utfört får du ett Tack-kort (upp till{" "}
            {kronor(settings.rewardValueOre)}, dock högst det belopp kortet drog
            av på jobbet). Tack-kort kan användas av vem som
            helst men ger inget nytt Tack-kort. Högst{" "}
            {settings.rewardMaxPerGiverPerYear} Tack-kort per person och år.
            Erbjudandet kan ändras eller upphöra; kort som redan skickats gäller
            som de står.
          </li>
        ) : null}
        <li>
          Köpta presentkort betalas efter överenskommelse med oss, med Swish
          eller kontant, antingen tillsammans med ditt eget jobb eller när du
          beställer. Kortet skickas när det är betalt.
        </li>
        <li>
          Presentkort kan inte bytas mot kontanter och återbetalas inte, utom
          när lagen kräver det. Har du tappat bort mejlet med kortet skickar vi
          det igen till samma e-postadress.
        </li>
      </ul>

      <h2>Reklamation</h2>
      <p>
        Är du inte nöjd med resultatet, hör av dig inom skälig tid så gör vi om
        arbetet eller återbetalar. Du har enligt konsumenttjänstlagen rätt att
        reklamera fel i tjänsten i upp till tre år.
      </p>

      <h2>Tvist</h2>
      <p>
        Kommer vi inte överens kan du vända dig till Allmänna
        reklamationsnämnden (ARN) eller EU:s onlineplattform för
        tvistlösning. Vi följer ARN:s rekommendationer.
      </p>

      <h2>Kontakt</h2>
      <p>
        {BRAND}
        <br />
        {CONTACT_EMAIL}
        <br />
        {CONTACT_PHONE_DISPLAY}
      </p>
    </LegalPage>
  );
}

function TermsEn({ settings }: { settings: GiftCardSettings }) {
  return (
    <LegalPage
      locale="en"
      title="Terms and cancellation"
      updated={`Last updated ${UPDATED}`}
    >
      <h2>The service</h2>
      <p>
        {BRAND} restores headlights and applies PPF film at your address within
        Stockholm County. Website prices are 899 kr for polishing, 1899 kr for
        PPF film and 2599 kr for polishing + PPF, per pair including VAT, unless
        otherwise agreed. A visit normally takes about an hour.
      </p>

      <h2>Booking</h2>
      <p>
        A booking is binding once you receive an email confirmation. The car
        needs to be accessible outdoors at the address you gave, at the booked
        time.
      </p>

      <h2>Cancellation and rescheduling</h2>
      <ul>
        <li>
          Cancelling or rescheduling at least 24 hours before the booked time is
          free.
        </li>
        <li>
          For cancellations later than 24 hours before the visit, or if we
          cannot reach the car on arrival, we may charge half the price of the
          booked slot.
        </li>
        <li>
          If we need to move your slot, for example because of weather or
          illness, we contact you as soon as we can and offer a new time or a
          full refund.
        </li>
      </ul>
      <p>
        The easiest way to cancel is to reply to the confirmation email or call{" "}
        {CONTACT_PHONE_DISPLAY}.
      </p>

      <h2>Right of withdrawal for distance purchases</h2>
      <p>
        When you book through the website, the Swedish Distance
        Contracts Act (2005:59) gives you 14 days from the day the contract was
        entered into to withdraw from the purchase.
      </p>
      <p>
        If you want the work carried out before that period ends, you must
        explicitly agree to it, which you do with the checkbox in the booking form. The
        right of withdrawal lapses once the service has been fully performed. If
        you withdraw after the work has started but before it is finished, we
        may charge for the part already carried out.
      </p>
      <p>
        You may use the Swedish Consumer Agency&apos;s standard withdrawal form,
        or simply notify us at {CONTACT_EMAIL}.
      </p>

      <h2>Payment</h2>
      <p>
        You pay nothing when you book. The booking is confirmed straight away by
        email, and payment is made only after we have done the job and you have
        seen the result. All prices include 25% Swedish VAT. If you have a gift
        card, its value is taken off what you pay.
      </p>

      <h2>Gift cards</h2>
      <ul>
        <li>
          A gift card has a code in the form SP-XXXX-XXXX and can be used on
          all our services within our area in Stockholm County. Its value is
          taken off the price of the job.
        </li>
        <li>
          Bought gift cards are valid for {months(settings.paidValidDays, "en")}{" "}
          from when they are sent
          {settings.giveawayEnabled
            ? `, give-away cards for ${months(settings.giveawayValidDays, "en")}`
            : ""}
          {settings.rewardEnabled
            ? ` and thank-you cards for ${months(settings.rewardValidDays, "en")}`
            : ""}
          . The last valid day is on the card.
        </li>
        <li>
          If the card is worth more than the job, the rest stays on the card
          while it is valid.
        </li>
        <li>
          One code per booking. The code is reserved when you book and used
          when the job is done. If you cancel, or the visit does not happen,
          the card is released and can be used again.
        </li>
        {settings.giveawayEnabled ? (
          <li>
            A give-away card ({kronor(settings.giveawayValueOre)}) is sent after
            your own job for you to give to someone else. It is only for people
            who have not used us before, and cannot be used by the person who
            received it.
          </li>
        ) : null}
        {settings.rewardEnabled ? (
          <li>
            When a friend has used your give-away card, or a gift card you
            bought, and the job is done, you get a thank-you card (up to{" "}
            {kronor(settings.rewardValueOre)}, but never more than the card took
            off that job). Thank-you cards can be used by
            anyone but do not earn a new one. At most{" "}
            {settings.rewardMaxPerGiverPerYear} thank-you cards per person per
            year. The offer may change or end; cards already sent stay valid as
            stated.
          </li>
        ) : null}
        <li>
          Bought gift cards are paid as agreed with us, by Swish or cash,
          either together with your own job or when you order. The card is
          sent once it is paid.
        </li>
        <li>
          Gift cards cannot be exchanged for cash and are not refunded, except
          where the law requires it. If you lose the email with the card, we
          send it again to the same address.
        </li>
      </ul>

      <h2>Complaints</h2>
      <p>
        If you are not happy with the result, contact us within a reasonable
        time and we will redo the work or refund you. Under the Swedish Consumer
        Services Act you may report a fault in the service for up to three
        years.
      </p>

      <h2>Disputes</h2>
      <p>
        If we cannot reach an agreement you can turn to the Swedish National
        Board for Consumer Disputes (ARN) or the EU online dispute resolution
        platform. We follow ARN&apos;s recommendations.
      </p>

      <h2>Contact</h2>
      <p>
        {BRAND}
        <br />
        {CONTACT_EMAIL}
        <br />
        {CONTACT_PHONE_DISPLAY}
      </p>
    </LegalPage>
  );
}
