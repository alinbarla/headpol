import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/layout/LegalPage";
import { CookieSettingsButton } from "@/components/ui/CookieSettingsButton";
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
        <li>
          Om du väljer att skicka en bild i chatten: bilden på dina
          strålkastare. Den förminskas i din webbläsare och platsdata (EXIF)
          tas bort innan den skickas
        </li>
        <li>
          Om du ber oss ringa upp: telefonnummer, namn om du anger det, vilken
          tid som passar, vad det gäller, vilken sida du var på och en saltad,
          förkortad kontrollsumma av din IP-adress (för att stoppa missbruk)
        </li>
        <li>
          Presentkort: köparens namn, e-postadress och telefonnummer,
          mottagarens namn och hälsningen på kortet, kortets kod, värde och
          saldo, och vilka bokningar kortet har använts på. Ge bort-kort
          sparas med namn, e-post och telefon från bokningen de hör till
        </li>
        <li>
          Besöksstatistik: vilka sidor du besöker, enhetstyp, trafikkälla,
          ungefärlig ort och en förkortad IP-adress
        </li>
        <li>
          Endast om du kryssat i <strong>Analys</strong>: hur du klickar och
          scrollar (heatmap), ett besöks-id som känner igen din webbläsare, din
          fullständiga IP-adress och det du skriver i bokningsformuläret innan
          du skickar det (namn, e-post, telefon, adress)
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
        <li>
          För att Teo ska kunna titta på en bild du skickar i chatten och
          svara om polering hjälper. Bilden sparas privat och ses bara av
          oss; AI-assistenten Lumi ser aldrig bilder. Rättslig grund:
          berättigat intresse.
        </li>
        <li>
          För att ringa upp dig när du har bett om det. Rättslig grund:
          berättigat intresse, och åtgärder innan ett avtal ingås.
        </li>
        <li>
          För att ta fram en offert och kontakta ditt företag när du har
          begärt offert på sidan För företag. Vi sparar företagets namn,
          kontaktpersonens namn, telefonnummer, e-post, antal bilar och ditt
          meddelande. Rättslig grund: berättigat intresse, och åtgärder innan
          ett avtal ingås.
        </li>
        <li>
          För att sälja, skicka och lösa in presentkort, och dra av värdet
          från rätt bokning. Rättslig grund: fullgörande av avtal, och
          bokföringslagen för köpta kort.
        </li>
        <li>
          För att skicka ett Ge bort-kort efter ditt jobb. Rättslig grund:
          berättigat intresse.
        </li>
        <li>
          För att stoppa missbruk av formulären (uppringning, presentkort och
          kodkontroll) med en saltad kontrollsumma av din IP-adress.
          Rättslig grund: berättigat intresse.
        </li>
        <li>
          För att räkna besök och se vilka sidor som fungerar, utan att spara
          något i din webbläsare. Rättslig grund: berättigat intresse.
        </li>
        <li>
          För att förbättra webbplatsen med heatmap. Har du skrivit din
          e-postadress i bokningsformuläret men inte slutfört bokningen kan
          du få ett personligt mejl från Teo om just den bokningen, en gång.
          Rättslig grund: ditt samtycke (kryssrutan Analys), som du kan
          återkalla när som helst.
        </li>
      </ul>
      <p>
        Vi skickar inga nyhetsbrev eller reklamutskick. Mejlen från oss gäller
        din bokning, ditt presentkort (till exempel ett Ge bort-kort efter ditt
        jobb) och, om du började
        boka utan att slutföra, högst ett personligt mejl om den bokningen.
        Vi säljer aldrig dina uppgifter vidare.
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
          <strong>Google</strong> används för bekräftelsemejl, presentkort och
          aviseringar om chattar och uppringningar (Gmail) samt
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
        efter det senaste meddelandet, och bilder i chatten raderas samtidigt
        som chatten. Besöksstatistik och heatmap raderas
        efter 30 dagar. Uppgifter från en påbörjad men inte slutförd bokning
        raderas när du bokar, eller senast tolv månader efter ditt besök.
        Förfrågningar om uppringning och offertförfrågningar från företag
        raderas efter tolv månader. Presentkort,
        och vilka bokningar de har använts på, sparas medan kortet gäller och
        därefter så länge bokföringslagen kräver. Kontrollsummorna från
        kodkontrollen och presentkortsformuläret raderas efter två dygn; vid en
        uppringning sparas kontrollsumman med förfrågan och raderas med den.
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
        marknadsföringskakor i cookie-bannern.
      </p>
      <p>
        Utan ditt samtycke räknar vi besök utan att spara eller läsa något i
        din webbläsare: sida, enhetstyp, trafikkälla (annons, sökning,
        hänvisning eller direkt), ungefärlig ort och en förkortad IP-adress.
        Vi räknar också hur många som tar sig till bokningens steg (bokningen
        visas, datum, tid, uppgifter, skicka, ringa) som ett antal per dag,
        sida, enhetstyp och trafikkälla, utan något som kan knytas till dig.
        Trafikkällan följer med bokningen om du bokar under samma besök.
      </p>
      <p>
        Om du kryssar i <strong>Analys</strong> sparar vi dessutom ett
        besöks-id och din trafikkälla lokalt i webbläsaren i upp till 30 dagar,
        registrerar klick och scroll för vår heatmap och sparar det du skriver
        i bokningsformuläret innan du skickar det. Ditt språkval och ditt
        cookieval kan sparas lokalt.
      </p>
      <p>
        Några funktioner sparar en liten uppgift i webbläsaren utan att
        använda den för mätning. När du har svarat i cookie-bannern (oavsett
        om du godkänner eller nekar) sparar chatten <code>sp-chat-opened</code>{" "}
        (localStorage, att du har öppnat chatten) och <code>sp-chat-teaser</code>{" "}
        (sessionStorage, att hälsningsbubblan har visats). Ingen av dem
        innehåller personuppgifter. Skriver du in eller öppnar en länk med en
        presentkortskod sparas koden i <code>sp-giftcode</code>{" "}
        (sessionStorage) så att den följer med till bokningen. Den finns bara
        i fliken du har öppen och tas bort när du bokar, tar bort koden eller
        stänger fliken.
      </p>
      <p>
        Du kan ändra eller återkalla ditt val när som helst via{" "}
        <CookieSettingsButton
          label="Cookieinställningar"
          className="underline underline-offset-4"
        />{" "}
        här eller längst ner på varje sida. Återkallar du tar vi bort det vi
        sparat i webbläsaren och slutar samla in.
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
        <li>
          If you ask us to call you: phone number, name if given, preferred
          time, topic, the page you were on and a salted, shortened hash of
          your IP address (to stop abuse)
        </li>
        <li>
          Gift cards: the buyer&apos;s name, email and phone, the recipient&apos;s
          name and the greeting on the card, the card&apos;s code, value and
          balance, and the bookings it was used on
        </li>
        <li>
          Visit statistics: the pages you visit, device type, traffic source,
          approximate location and a shortened IP address
        </li>
        <li>
          Only if you tick <strong>Analytics</strong>: how you click and scroll
          (heatmap), a visitor id that recognises your browser, your full IP
          address and what you type into the booking form before you send it
          (name, email, phone, address)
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
        <li>
          To call you back when you ask us to. Legal basis: legitimate
          interest, and steps before a contract.
        </li>
        <li>
          To sell, send and redeem gift cards and take their value off the
          right booking. Legal basis: performance of a contract, and the
          Bookkeeping Act for bought cards.
        </li>
        <li>
          To send a give-away card after your job and a thank-you card when a
          friend has used it. Legal basis: legitimate interest.
        </li>
        <li>
          To stop abuse of the forms (callback, gift cards and code checks)
          with a salted hash of your IP address. Legal basis: legitimate
          interest.
        </li>
        <li>
          To count visits and see which pages work, without storing anything
          in your browser. Legal basis: legitimate interest.
        </li>
        <li>
          To improve the website with a heatmap. If you typed your email into
          the booking form but did not finish, you may get one personal email
          from Teo about that booking. Legal basis: your consent (the
          Analytics checkbox), which you can withdraw at any time.
        </li>
      </ul>
      <p>
        We send no newsletters or marketing. Our emails are about your
        booking, your gift card (such as a give-away card after your job and
        a thank-you card when a friend has used it) and, if you started a
        booking without finishing, at most one personal email about it. We
        never sell your data on.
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
          Anthropic’s commercial terms it is not used to train their AI models.
          The data is processed in the US under Anthropic’s data processing
          agreement.
        </li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        Booking data is kept for three years, matching the complaint period
        under the Swedish Consumer Services Act. Records that count as
        accounting information, such as payments and refunds, are kept for seven
        years as required by the Swedish Bookkeeping Act. Chats are deleted
        twelve months after the last message. Visit statistics and heatmap
        data are deleted after 30 days. Details from a booking you started but
        did not finish are deleted when you book, or at the latest twelve
        months after your visit. Callback requests are deleted after twelve
        months. Gift cards and the bookings they were used on are kept while
        the card is valid and then as long as the Bookkeeping Act requires.
        The hashes from code checks and the gift card form are deleted after
        two days; for a callback the hash is kept with the request and deleted
        with it.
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
        marketing cookies in the cookie banner.
      </p>
      <p>
        Without your consent we count visits without storing or reading
        anything in your browser: page, device type, traffic source (ad,
        search, referral or direct), approximate location and a shortened IP
        address. We also count how many visitors reach each booking step
        (booking shown, date, time, details, send, call) as a number per day,
        page, device type and traffic source, with nothing that can be linked
        to you. The traffic source is attached to your booking if you book
        during the same visit.
      </p>
      <p>
        If you tick <strong>Analytics</strong> we also keep a visitor id and
        your traffic source in your browser for up to 30 days, record clicks
        and scrolling for our heatmap and save what you type into the booking
        form before you send it. Your language preference and cookie choice may
        be stored locally.
      </p>
      <p>
        Some features keep a small value in your browser that is not used for
        measurement. After you answer the cookie banner (accept or decline),
        the chat stores <code>sp-chat-opened</code> (localStorage) and{" "}
        <code>sp-chat-teaser</code> (sessionStorage), neither holding personal
        data. A gift card code you type in or open from a link is kept in{" "}
        <code>sp-giftcode</code> (sessionStorage) so it reaches the booking;
        it stays in that tab only and is removed when you book, remove the
        code or close the tab.
      </p>
      <p>
        You can change or withdraw your choice at any time via{" "}
        <CookieSettingsButton
          label="Cookie settings"
          className="underline underline-offset-4"
        />{" "}
        here or at the bottom of every page. If you withdraw, we remove what we
        stored in your browser and stop collecting.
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
