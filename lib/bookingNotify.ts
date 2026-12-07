import nodemailer from "nodemailer";
import {
  CONTACT_PHONE_DISPLAY,
  formatBookingDate,
  formatOre,
  formatSwedishPostalCode,
  isCompletePostalCode,
  isStockholmCountyPostalCode,
  parseDateKey,
} from "@/lib/booking";
import { BRAND } from "@/lib/seo";
import { productName } from "@/lib/products";
import { addDaysToDateKey, stockholmDateKey } from "@/lib/time";

export const BOOKING_MAILBOX = "teo@stralkastarpolering.se";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getTransporter() {
  const user = process.env.GMAIL_USER ?? BOOKING_MAILBOX;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!pass) {
    throw new Error("Missing GMAIL_APP_PASSWORD");
  }

  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
}

export type MailAttachment = {
  filename: string;
  content: Buffer | Uint8Array;
  contentType: string;
};

async function sendMail(input: {
  to: string;
  subject: string;
  html: string;
  /** Plain-text alternative (better inbox placement). */
  text?: string;
  replyTo?: string;
  /** Display name in the From header. Defaults to the site brand. */
  fromName?: string;
  attachments?: MailAttachment[];
}): Promise<void> {
  const user = process.env.GMAIL_USER ?? BOOKING_MAILBOX;
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `${input.fromName ?? BRAND} <${user}>`,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    replyTo: input.replyTo,
    attachments: input.attachments?.map((file) => ({
      filename: file.filename,
      content: Buffer.from(file.content),
      contentType: file.contentType,
    })),
  });
}

/**
 * Any customer-facing email (gift cards, rewards, lead follow-ups). Throws on
 * failure so the caller can store the error and offer a resend; callers that
 * run inside a status change must catch it (a mail failure never undoes it).
 */
export async function sendSiteMail(input: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  /** Display name in the From header, e.g. "Teo på Strålkastarpolering". */
  fromName?: string;
  attachments?: MailAttachment[];
}): Promise<void> {
  await sendMail({
    ...input,
    replyTo: process.env.GMAIL_USER ?? BOOKING_MAILBOX,
  });
}

/** Plain alert to the owner's own mailbox (chat handovers and the like). */
export async function sendOwnerMail(input: {
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<boolean> {
  try {
    await sendMail({
      to: process.env.GMAIL_USER ?? BOOKING_MAILBOX,
      subject: input.subject,
      html: input.html,
      replyTo: input.replyTo,
    });
    return true;
  } catch (error) {
    // One short line: SMTP errors can be long and carry addresses.
    console.error("Owner mail failed", error instanceof Error ? error.message.replace(/ +/g, " ").slice(0, 200) : "unknown error");
    return false;
  }
}

export { escapeHtml };

/**
 * Shared shape for the transactional emails the admin and the webhook send.
 * These are triggered from booking records rather than from the booking form.
 */
type CustomerNotice = {
  date: string;
  time: string;
  name: string;
  email: string;
  locale: string;
  serviceId?: string | null;
};

function localeOf(notice: { locale: string }): "sv" | "en" {
  return notice.locale === "en" ? "en" : "sv";
}

function whenLine(notice: CustomerNotice): string {
  const locale = localeOf(notice);
  const dateLabel = formatBookingDate(parseDateKey(notice.date), locale);
  return `${escapeHtml(dateLabel)} · ${escapeHtml(notice.time)}`;
}

function signature(): string {
  return `<p>${escapeHtml(BRAND)}<br/>${escapeHtml(BOOKING_MAILBOX)}<br/>${escapeHtml(
    CONTACT_PHONE_DISPLAY
  )}</p>`;
}

/**
 * Fire-and-forget: a failed email must never roll back the change it reports.
 * Resolves to whether the message was handed to Gmail.
 */
async function sendToCustomer(
  notice: CustomerNotice,
  copy: { subject: string; html: string }
): Promise<boolean> {
  if (!notice.email) return false;

  const mailbox = process.env.GMAIL_USER ?? BOOKING_MAILBOX;
  try {
    await sendMail({
      to: notice.email,
      subject: copy.subject,
      html: copy.html,
      replyTo: mailbox,
    });
    return true;
  } catch (error) {
    // Message only, recipient addresses redacted (the SMTP error names them).
    const reason = (error instanceof Error ? error.message : String(error))
      .replace(/[^ <>"',;]+@[^ <>"',;]+/g, "[email]")
      .slice(0, 300);
    console.error(`[mail] failed (${reason})`, { to: "[redacted]", kind: copy.subject.slice(0, 40) });
    return false;
  }
}

export async function notifyBookingRescheduled(
  notice: CustomerNotice & { previousDate: string; previousTime: string }
): Promise<void> {
  const locale = localeOf(notice);
  const previous = `${escapeHtml(
    formatBookingDate(parseDateKey(notice.previousDate), locale)
  )} · ${escapeHtml(notice.previousTime)}`;

  const copy =
    locale === "en"
      ? {
          subject: `Your booking moved — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Your headlight restoration has been moved.</p>
        <p>Previously: <s>${previous}</s><br/>
        New time: <strong>${whenLine(notice)}</strong></p>
        <p>If this does not suit you, call ${escapeHtml(CONTACT_PHONE_DISPLAY)} or reply to this email.</p>
        ${signature()}
      `,
        }
      : {
          subject: `Din tid är flyttad — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Din tid för strålkastarpolering har flyttats.</p>
        <p>Tidigare: <s>${previous}</s><br/>
        Ny tid: <strong>${whenLine(notice)}</strong></p>
        <p>Passar det inte, ring ${escapeHtml(CONTACT_PHONE_DISPLAY)} eller svara på det här mejlet.</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

export async function notifyBookingCancelled(
  notice: CustomerNotice & { reason?: string; refundAmountOre?: number }
): Promise<void> {
  const locale = localeOf(notice);
  const reason = notice.reason?.trim()
    ? `<p>${escapeHtml(notice.reason.trim())}</p>`
    : "";

  const refunded =
    typeof notice.refundAmountOre === "number" && notice.refundAmountOre > 0
      ? escapeHtml(formatOre(notice.refundAmountOre))
      : null;

  const copy =
    locale === "en"
      ? {
          subject: `Booking cancelled — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Your booking on <strong>${whenLine(notice)}</strong> has been cancelled.</p>
        ${reason}
        ${
          refunded
            ? `<p>We have refunded <strong>${refunded}</strong>. The money will arrive in your bank account within a few business days (Swish refunds are usually faster).</p>`
            : ""
        }
        <p>To book a new time, visit our site or call ${escapeHtml(CONTACT_PHONE_DISPLAY)}.</p>
        ${signature()}
      `,
        }
      : {
          subject: `Bokning avbokad — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Din bokning <strong>${whenLine(notice)}</strong> är avbokad.</p>
        ${reason}
        ${
          refunded
            ? `<p>Vi har återbetalat <strong>${refunded}</strong>. Pengarna kommer in på ditt konto inom några bankdagar (Swish-återbetalningar går oftast snabbare).</p>`
            : ""
        }
        <p>Vill du boka en ny tid, gå in på vår webbplats eller ring ${escapeHtml(CONTACT_PHONE_DISPLAY)}.</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

/** A gift card code reserved on a booking (see lib/giftcards/engine reserveCode). */
export type BookingGiftCardNotice = {
  code: string;
  /** What the card takes off the job (öre). */
  discountOre: number;
  /** The product price before the card (öre). */
  fullPriceOre: number;
};

export async function notifyBookingConfirmed(
  notice: CustomerNotice & {
    /** What the customer pays after the job (already minus any gift card). */
    amountOre: number;
    address: string;
    giftCard?: BookingGiftCardNotice | null;
    /** A code was sent with the booking but could not be used. */
    giftCodeNotApplied?: boolean;
    /** Slot deal ("Lediga tider i veckan") taken off the catalog price (öre). */
    slotDiscountOre?: number;
    /** The catalog price before any deal or gift card (öre). */
    catalogPriceOre?: number;
  }
): Promise<void> {
  const locale = localeOf(notice);
  const amount = escapeHtml(formatOre(notice.amountOre));
  const address = escapeHtml(notice.address);
  const service = escapeHtml(productName(notice.serviceId, locale));
  const gift = notice.giftCard && notice.giftCard.discountOre > 0 ? notice.giftCard : null;
  const deal = notice.slotDiscountOre && notice.slotDiscountOre > 0 ? notice.slotDiscountOre : 0;
  const fullOre = notice.catalogPriceOre ?? gift?.fullPriceOre ?? notice.amountOre;
  const breakdown = gift !== null || deal > 0;

  const priceSv = breakdown
    ? `<p>Ordinarie pris: <s>${escapeHtml(formatOre(fullOre))}</s><br/>
        ${deal > 0 ? `Tidsrabatt: −${escapeHtml(formatOre(deal))}<br/>` : ""}
        ${gift ? `Presentkort ${escapeHtml(gift.code)}: −${escapeHtml(formatOre(gift.discountOre))}<br/>` : ""}
        Att betala efter jobbet: <strong>${amount}</strong> inkl. moms</p>
        ${gift ? "<p>Presentkortet är reserverat för den här bokningen och dras av när jobbet är klart. Avbokar du får du tillbaka det.</p>" : ""}`
    : `<p>Pris: <strong>${amount}</strong> inkl. moms</p>`;
  const priceEn = breakdown
    ? `<p>Regular price: <s>${escapeHtml(formatOre(fullOre))}</s><br/>
        ${deal > 0 ? `Time discount: −${escapeHtml(formatOre(deal))}<br/>` : ""}
        ${gift ? `Gift card ${escapeHtml(gift.code)}: −${escapeHtml(formatOre(gift.discountOre))}<br/>` : ""}
        To pay after the job: <strong>${amount}</strong> incl. VAT</p>
        ${gift ? "<p>The gift card is reserved for this booking and used when the job is done. If you cancel, you get it back.</p>" : ""}`
    : `<p>Price: <strong>${amount}</strong> incl. VAT</p>`;
  const notAppliedSv = notice.giftCodeNotApplied
    ? `<p>Presentkortskoden du angav kunde inte användas på den här bokningen, så priset ovan gäller utan presentkort. Ring ${escapeHtml(
        CONTACT_PHONE_DISPLAY
      )} så hjälper vi dig.</p>`
    : "";
  const notAppliedEn = notice.giftCodeNotApplied
    ? `<p>The gift card code you entered could not be used on this booking, so the price above is without a gift card. Call ${escapeHtml(
        CONTACT_PHONE_DISPLAY
      )} and we will help you.</p>`
    : "";

  const copy =
    locale === "en"
      ? {
          subject: `Booking confirmed — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Thank you, your slot is booked.</p>
        <p>Service: <strong>${service}</strong></p>
        <p><strong>${whenLine(notice)}</strong></p>
        ${priceEn}
        ${notAppliedEn}
        <p>You pay nothing now. Payment is made after we have finished the job, once you have seen the result.</p>
        <p>We come to you at:<br/>${address}</p>
        ${signature()}
      `,
        }
      : {
          subject: `Bokning bekräftad — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Tack! Din tid är bokad.</p>
        <p>Tjänst: <strong>${service}</strong></p>
        <p><strong>${whenLine(notice)}</strong></p>
        ${priceSv}
        ${notAppliedSv}
        <p>Du betalar ingenting nu. Betalningen sker när vi är klara med jobbet och du har sett resultatet.</p>
        <p>Vi kommer till dig på:<br/>${address}</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

/**
 * "idag kl 14:00" / "i morgon kl 08:00" (en: "today at" / "tomorrow at"), worked
 * out from Stockholm dates at send time. Further out it falls back to the
 * formatted date, so the wording is never wrong when a send runs late or early.
 */
export function reminderWhenPhrase(
  date: string,
  time: string,
  locale: "sv" | "en",
  now: Date = new Date()
): string {
  const today = stockholmDateKey(now);
  const at = locale === "en" ? "at" : "kl";
  if (date === today) return `${locale === "en" ? "today" : "idag"} ${at} ${time}`;
  if (date === addDaysToDateKey(today, 1)) {
    return `${locale === "en" ? "tomorrow" : "i morgon"} ${at} ${time}`;
  }
  return `${formatBookingDate(parseDateKey(date), locale)} ${at} ${time}`;
}

/**
 * The one reminder email (5 h or 1 h before, see lib/reminders/schedule.ts).
 * Resolves to whether Gmail took the message, so the cron can undo its claim
 * on a failure. Plain reminder only: no review request, no marketing.
 * There is no self-service reschedule or cancel link, so it says call or reply.
 */
export async function notifyReminder(
  notice: CustomerNotice & { address: string },
  now: Date = new Date()
): Promise<boolean> {
  const locale = localeOf(notice);
  const address = escapeHtml(notice.address);
  const service = escapeHtml(productName(notice.serviceId, locale));
  const when = reminderWhenPhrase(notice.date, notice.time, locale, now);
  const phone = escapeHtml(CONTACT_PHONE_DISPLAY);

  const copy =
    locale === "en"
      ? {
          subject: `Reminder: your appointment ${when} — ${BRAND}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>A reminder about your appointment <strong>${escapeHtml(when)}</strong>.</p>
        <p>Service: <strong>${service}</strong></p>
        <p>We come to you at:<br/>${address}</p>
        <p>Please make sure the car is accessible and parked outside.</p>
        <p>Need to move or cancel? Call ${phone} or reply to this email.</p>
        ${signature()}
      `,
        }
      : {
          subject: `Påminnelse: din tid ${when} — ${BRAND}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>En påminnelse om din tid <strong>${escapeHtml(when)}</strong>.</p>
        <p>Tjänst: <strong>${service}</strong></p>
        <p>Vi kommer till dig på:<br/>${address}</p>
        <p>Se gärna till att bilen står tillgänglig utomhus.</p>
        <p>Behöver du flytta eller avboka? Ring ${phone} eller svara på det här mejlet.</p>
        ${signature()}
      `,
        };

  return sendToCustomer(notice, copy);
}

/**
 * Owner-facing alert, always in Swedish. Sent straight from the booking form;
 * the customer pays after the job.
 */
export async function notifyOwnerBooking(notice: {
  date: string;
  time: string;
  name: string;
  phone: string;
  address: string;
  email?: string;
  amountOre?: number;
  source: "web" | "admin";
  serviceId?: string | null;
  /** A gift card reserved on the booking (amountOre is already minus it). */
  giftCard?: BookingGiftCardNotice | null;
  /** A code came with the booking but could not be used: the internal reason. */
  giftCodeRefused?: string | null;
  /** Slot deal taken off the catalog price (öre). */
  slotDiscountOre?: number;
  /** The catalog price before any deal or gift card (öre). */
  catalogPriceOre?: number;
}): Promise<void> {
  const mailbox = process.env.GMAIL_USER ?? BOOKING_MAILBOX;
  const heading =
    notice.source === "web"
      ? "Ny bokning via webbplatsen. Kunden betalar efter utfört jobb."
      : "Bokning inlagd från admin.";
  const title = notice.source === "web" ? "Ny bokning" : "Manuell bokning";
  const gift = notice.giftCard && notice.giftCard.discountOre > 0 ? notice.giftCard : null;
  const ownerDeal = notice.slotDiscountOre && notice.slotDiscountOre > 0 ? notice.slotDiscountOre : 0;

  const lines = [
    `Namn: ${escapeHtml(notice.name)}`,
    `Tjänst: ${escapeHtml(productName(notice.serviceId, "sv"))}`,
    `Telefon: ${escapeHtml(notice.phone)}`,
    notice.email ? `E-post: ${escapeHtml(notice.email)}` : null,
    `Adress: ${escapeHtml(notice.address)}`,
    gift || ownerDeal > 0
      ? `Ordinarie pris: ${escapeHtml(formatOre(notice.catalogPriceOre ?? gift?.fullPriceOre ?? notice.amountOre ?? 0))}`
      : null,
    ownerDeal > 0 ? `Tidsrabatt (lediga tider): −${escapeHtml(formatOre(ownerDeal))}` : null,
    gift
      ? `Presentkort ${escapeHtml(gift.code)}: −${escapeHtml(formatOre(gift.discountOre))} (reserverat, dras när jobbet markeras Completed)`
      : null,
    typeof notice.amountOre === "number"
      ? `${gift || ownerDeal > 0 ? "Att ta betalt" : "Pris"}: ${escapeHtml(formatOre(notice.amountOre))}`
      : null,
    notice.giftCodeRefused
      ? `Kunden skrev en presentkortskod som inte kunde användas (${escapeHtml(
          notice.giftCodeRefused
        )}). Bokningen gäller till ordinarie pris.`
      : null,
  ].filter(Boolean);

  try {
    await sendMail({
      to: mailbox,
      subject: `${title} ${notice.date} ${notice.time} — ${notice.name}`,
      html: `
        <p>${heading}</p>
        <p><strong>${escapeHtml(notice.date)} · ${escapeHtml(notice.time)}</strong></p>
        <p>${lines.join("<br/>")}</p>
      `,
    });
  } catch (error) {
    console.error("Owner booking alert failed", error);
  }
}

export function parseBookingContact(body: {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  postalCode?: string;
  locale?: string;
}):
  | {
      name: string;
      email: string;
      phone: string;
      address: string;
      postalCode: string;
      locale: "sv" | "en";
    }
  | { error: string } {
  const name = (body.name ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const phone = (body.phone ?? "").trim();
  const address = (body.address ?? "").trim().replace(/\s+/g, " ");
  const postalCode = formatSwedishPostalCode(body.postalCode ?? "");
  const locale = body.locale === "en" ? "en" : "sv";

  if (name.length < 2 || name.length > 80) {
    return { error: "Invalid name" };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { error: "Invalid email" };
  }

  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || phone.length > 40) {
    return { error: "Invalid phone" };
  }

  if (address.length < 8 || address.length > 200) {
    return { error: "Invalid address" };
  }

  if (!isCompletePostalCode(postalCode)) {
    return { error: "Invalid postal code" };
  }

  if (!isStockholmCountyPostalCode(postalCode)) {
    return { error: "OUT_OF_SERVICE_AREA" };
  }

  return { name, email, phone, address, postalCode, locale };
}

export const SMOOTHERLY_FROM_NAME = "Smootherly.se";

function smootherlySignature(): string {
  return `<p>${escapeHtml(SMOOTHERLY_FROM_NAME)} · ${escapeHtml(BRAND)}<br/>${escapeHtml(
    BOOKING_MAILBOX
  )}<br/>${escapeHtml(CONTACT_PHONE_DISPLAY)}</p>`;
}

/**
 * Dual confirmation for the unpaid Smootherly.se collaboration landing.
 * Both messages use the Smootherly.se From display name.
 */
export async function notifySmootherlyBooking(notice: {
  date: string;
  time: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  locale: string;
  message?: string | null;
  amountOre?: number;
}): Promise<void> {
  const locale = localeOf(notice);
  const when = whenLine(notice);
  const address = escapeHtml(notice.address);
  const messageLabel = locale === "en" ? "Message" : "Meddelande";
  const priceLabel = locale === "en" ? "Price" : "Pris";
  const messageHtml = notice.message?.trim()
    ? `<p>${messageLabel}: ${escapeHtml(notice.message.trim())}</p>`
    : "";
  const priceHtml =
    typeof notice.amountOre === "number"
      ? `<p>${priceLabel}: <strong>${escapeHtml(formatOre(notice.amountOre))}</strong></p>`
      : "";

  const customerCopy =
    locale === "en"
      ? {
          subject: `Booking confirmed — ${SMOOTHERLY_FROM_NAME} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Thanks for booking through <strong>${escapeHtml(SMOOTHERLY_FROM_NAME)}</strong>. Your slot is confirmed.</p>
        <p><strong>${when}</strong></p>
        <p>We come to you at:<br/>${address}</p>
        ${priceHtml}
        ${messageHtml}
        <p>If anything changes, call ${escapeHtml(CONTACT_PHONE_DISPLAY)} or reply to this email.</p>
        ${smootherlySignature()}
      `,
        }
      : {
          subject: `Bokning bekräftad — ${SMOOTHERLY_FROM_NAME} ${notice.date} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Tack för din bokning via <strong>${escapeHtml(SMOOTHERLY_FROM_NAME)}</strong>. Din tid är bekräftad.</p>
        <p><strong>${when}</strong></p>
        <p>Vi kommer till dig på:<br/>${address}</p>
        ${priceHtml}
        ${messageHtml}
        <p>Har något ändrats, ring ${escapeHtml(CONTACT_PHONE_DISPLAY)} eller svara på det här mejlet.</p>
        ${smootherlySignature()}
      `,
        };

  const mailbox = process.env.GMAIL_USER ?? BOOKING_MAILBOX;

  try {
    await sendMail({
      to: notice.email,
      subject: customerCopy.subject,
      html: customerCopy.html,
      replyTo: mailbox,
      fromName: SMOOTHERLY_FROM_NAME,
    });
  } catch (error) {
    console.error("Smootherly customer email failed", error);
  }

  const ownerLines = [
    `Namn: ${escapeHtml(notice.name)}`,
    `Telefon: ${escapeHtml(notice.phone)}`,
    `E-post: ${escapeHtml(notice.email)}`,
    `Adress: ${address}`,
    typeof notice.amountOre === "number"
      ? `Pris: ${escapeHtml(formatOre(notice.amountOre))} (obetald)`
      : null,
    notice.message?.trim()
      ? `Meddelande: ${escapeHtml(notice.message.trim())}`
      : null,
  ].filter(Boolean);

  try {
    await sendMail({
      to: mailbox,
      subject: `Ny Smootherly-bokning ${notice.date} ${notice.time} — ${notice.name}`,
      html: `
        <p>Ny bokning via ${escapeHtml(SMOOTHERLY_FROM_NAME)}.</p>
        <p><strong>${escapeHtml(notice.date)} · ${escapeHtml(notice.time)}</strong></p>
        <p>${ownerLines.join("<br/>")}</p>
      `,
      replyTo: notice.email,
      fromName: SMOOTHERLY_FROM_NAME,
    });
  } catch (error) {
    console.error("Smootherly owner email failed", error);
  }
}
