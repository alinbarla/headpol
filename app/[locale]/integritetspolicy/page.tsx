import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/layout/LegalPage";
import { Footer } from "@/components/layout/Footer";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import { routing, type Locale } from "@/lib/i18n";
import { BRAND, buildPageMetadata } from "@/lib/seo";

const UPDATED = "2026-12-07";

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
    path: "integritetspolicy",
    title: sv ? "Integritetspolicy" : "Privacy policy",
    description: sv
      ? `Så behandlar ${BRAND} dina personuppgifter enligt GDPR: vilka uppgifter vi sparar vid bokning, varför, hur länge och dina rättigheter.`
      : `How ${BRAND} handles your personal data under the GDPR.`,
  });
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale)) notFound();
  setRequestLocale(locale);

  return (
    <>
      {locale === "en" ? <PrivacyEn /> : <PrivacySv />}
      <Footer />
    </>
  );
}

function PrivacySv() {
  return (
    <LegalPage
      locale="sv"
      title="Integritetspolicy"
      updated={`Senast uppdaterad ${UPDATED}`}
    >
      <h2>Personuppgiftsansvarig</h2>
      <p>
        {BRAND} är personuppgiftsansvarig för de uppgifter du lämnar när du
        bokar. Kontakta oss på {CONTACT_EMAIL} eller {CONTACT_PHONE_DISPLAY} om
        du har frågor om hur vi behandlar dina uppgifter.
      </p>

      <h2>Vilka uppgifter vi samlar in</h2>
      <ul>
        <li>Namn, e-postadress och telefonnummer</li>
        <li>Adress och postnummer där arbetet ska utföras</li>
        <li>Bokad tid, språkval och eventuella noteringar om besöket</li>
        <li>Betalningsstatus och belopp — vi lagrar aldrig dina kortuppgifter</li>
        <li>
          Trafikkälla till bokningen (till exempel UTM-parametrar, Google Ads
          klick-id och hänvisande webbplats) så vi ser om du kom via annons,
          sökning eller direkt
        </li>
        <li>
          Det du skriver i chatten på webbplatsen, och namn, telefonnummer,
          e-post eller bilmodell om du lämnar dem där
        </li>
      </ul>

      <h2>Varför vi behandlar dem</h2>
      <ul>
        <li>
          För att kunna utföra tjänsten du bokat och kontakta dig om besöket.
          Rättslig grund: fullgörande av avtal.
        </li>
        <li>
          För att skicka bokningsbekräftelse, påminnelse och kvitto. Rättslig
          grund: fullgörande av avtal.
        </li>
        <li>
          För att uppfylla bokföringsskyldigheten. Rättslig grund: rättslig
          förpliktelse enligt bokföringslagen.
        </li>
        <li>
          För att se vilken kanal (till exempel Google Ads, organisk sökning
          eller direkttrafik) som ledde till en bokning. Rättslig grund:
          berättigat intresse.
        </li>
        <li>
          För att svara på dina frågor i chatten. Rättslig grund: berättigat
          intresse, och åtgärder innan ett avtal ingås när du vill boka.
        </li>
      </ul>
      <p>
        Vi använder inte dina uppgifter för marknadsföring och säljer dem aldrig
        vidare.
      </p>

      <h2>Personuppgiftsbiträden</h2>
      <p>Vi anlitar följande leverantörer som behandlar uppgifter åt oss:</p>
      <ul>
        <li>
          <strong>Supabase</strong> är vår databasleverantör och lagrar
          bokningsuppgifterna inom EU.
        </li>
        <li>
          <strong>Vercel</strong> driftar webbplatsen.
        </li>
        <li>
          <strong>Google</strong> används för bekräftelsemejl och aviseringar
          om chattar (Gmail) samt
          Google Tag Manager och Google Ads, som mäter när en bokning
          görs.
        </li>
        <li>
          <strong>Anthropic</strong> levererar AI-assistenten i chatten. Det du
          skriver i chatten skickas till Anthropic för att ett svar ska kunna
          skapas. Enligt Anthropics villkor för företagskunder används det inte
          för att träna deras AI-modeller. Uppgifterna behandlas i USA enligt
          Anthropics personuppgiftsbiträdesavtal.
        </li>
      </ul>

      <h2>Hur länge vi sparar uppgifterna</h2>
      <p>
        Bokningsuppgifter sparas i tre år, vilket motsvarar reklamationstiden
        enligt konsumenttjänstlagen. Underlag som räknas som
        räkenskapsinformation, till exempel betalningar och återbetalningar,
        sparas i sju år enligt bokföringslagen. Chattar raderas tolv månader
        efter det senaste meddelandet.
      </p>

      <h2>Dina rättigheter</h2>
      <p>
        Du har rätt att begära ett registerutdrag, rättelse av felaktiga
        uppgifter, radering, begränsning av behandlingen och dataportabilitet.
        Radering kan begränsas av vår bokföringsskyldighet. Hör av dig till{" "}
        {CONTACT_EMAIL} så svarar vi inom en månad.
      </p>
      <p>
        Om du anser att vi behandlar dina uppgifter felaktigt kan du klaga till
        Integritetsskyddsmyndigheten (IMY).
      </p>

      <h2>Kakor och mätning</h2>
      <p>
        Vi laddar Google Tag Manager med Consent Mode (standard: nekad). Då kan
        Google ta emot cookiefria pings även om du nekar kakor, men lagring och
        personalisering aktiveras först när du godkänt analys- eller
        marknadsföringskakor i cookie-bannern. Förstaparts-besöksdata (enhet,
        IP, trafikkälla som annonser/organiskt/hänvisning, heatmap och eventuell
        formulärtext) sparas från landning så vi kan se hur besökare hittar hit
        — kryssrutan <strong>Analys</strong> styr endast tredjeparts-mätning via
        Google Consent Mode, inte våra egna beacons. Trafikkälla sparas även
        lokalt i webbläsaren upp till 30 dagar och kopplas till bokningen när du
        slutför den. Ditt språkval kan sparas lokalt.
      </p>

      <p>
        <Link href="/villkor">Läs även våra villkor och avbokningsregler</Link>
        .
      </p>
    </LegalPage>
  );
}

function PrivacyEn() {
  return (
    <LegalPage
      locale="en"
      title="Privacy policy"
      updated={`Last updated ${UPDATED}`}
    >
      <h2>Data controller</h2>
      <p>
        {BRAND} is the data controller for the information you provide when you
        book. Contact us at {CONTACT_EMAIL} or {CONTACT_PHONE_DISPLAY} with any
        questions about how we handle your data.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Name, email address and phone number</li>
        <li>The address and postcode where the work is carried out</li>
        <li>Your booked time, language preference and any notes about the visit</li>
        <li>Payment status and amount — we never store your card details</li>
        <li>
          Traffic source for the booking (for example UTM parameters, a Google
          Ads click id and the referring website) so we can see whether you
          arrived via an ad, search or direct visit
        </li>
        <li>
          What you write in the website chat, and your name, phone number, email
          or car model if you share them there
        </li>
      </ul>

      <h2>Why we process it</h2>
      <ul>
        <li>
          To carry out the service you booked and contact you about the visit.
          Legal basis: performance of a contract.
        </li>
        <li>
          To send booking confirmations, reminders and receipts. Legal basis:
          performance of a contract.
        </li>
        <li>
          To meet Swedish bookkeeping requirements. Legal basis: legal
          obligation.
        </li>
        <li>
          To see which channel (for example Google Ads, organic search or
          direct traffic) led to a booking. Legal basis: legitimate interest.
        </li>
        <li>
          To answer your questions in the chat. Legal basis: legitimate
          interest, and steps before a contract when you want to book.
        </li>
      </ul>
      <p>
        We do not use your data for marketing and never sell it on.
      </p>

      <h2>Processors</h2>
      <p>We use the following providers, who process data on our behalf:</p>
      <ul>
        <li>
          <strong>Supabase</strong> is our database provider and stores booking
          data within the EU.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website.
        </li>
        <li>
          <strong>Google</strong> is used for confirmation email and chat
          notifications (Gmail) and
          for Google Tag Manager and Google Ads, which measure when a booking
          is made.
        </li>
        <li>
          <strong>Anthropic</strong> provides the AI assistant in the chat. What
          you write in the chat is sent to Anthropic to produce a reply. Under
          Anthropic's commercial terms it is not used to train their AI models.
          The data is processed in the US under Anthropic's data processing
          agreement.
        </li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        Booking data is kept for three years, matching the complaint period
        under the Swedish Consumer Services Act. Records that count as
        accounting information, such as payments and refunds, are kept for seven
        years as required by the Swedish Bookkeeping Act. Chats are deleted
        twelve months after the last message.
      </p>

      <h2>Your rights</h2>
      <p>
        You have the right to request a copy of your data, correction of
        inaccurate data, erasure, restriction of processing and data
        portability. Erasure may be limited by our bookkeeping obligations.
        Email {CONTACT_EMAIL} and we will respond within one month.
      </p>
      <p>
        If you believe we handle your data incorrectly, you can complain to the
        Swedish Authority for Privacy Protection (IMY).
      </p>

      <h2>Cookies and measurement</h2>
      <p>
        We load Google Tag Manager with Consent Mode (default: denied). That
        lets Google receive cookieless pings even if you refuse cookies, but
        storage and personalization stay off until you accept analytics or
        marketing cookies in the cookie banner. First-party visit data (device,
        IP, traffic source such as ads/organic/referral, heatmap and any form
        text typed) is stored from landing so we can see how visitors find us —
        the <strong>Analytics</strong> checkbox only controls third-party
        measurement via Google Consent Mode, not our own beacons. Traffic source
        is also kept locally in the browser for up to 30 days and attached to
        the booking when you complete it. Your language preference may be stored
        locally.
      </p>

      <p>
        <Link href="/villkor">
          See also our terms and cancellation policy
        </Link>
        .
      </p>
    </LegalPage>
  );
}
