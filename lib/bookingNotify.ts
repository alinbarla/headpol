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
import { BRAND, GOOGLE_WRITE_REVIEW_URL } from "@/lib/seo";
import { productName } from "@/lib/products";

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

async function sendMail(input: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  /** Display name in the From header. Defaults to the site brand. */
  fromName?: string;
}): Promise<void> {
  const user = process.env.GMAIL_USER ?? BOOKING_MAILBOX;
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `${input.fromName ?? BRAND} <${user}>`,
    to: input.to,
    subject: input.subject,
    html: input.html,
    replyTo: input.replyTo,
  });
}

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
    console.error(`Email failed: ${copy.subject}`, error);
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

export async function notifyPaymentLink(
  notice: CustomerNotice & { amountOre: number; checkoutUrl: string }
): Promise<void> {
  const locale = localeOf(notice);
  const amount = escapeHtml(formatOre(notice.amountOre));
  const url = escapeHtml(notice.checkoutUrl);

  const copy =
    locale === "en"
      ? {
          subject: `Payment link — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Here is the payment link for your booking on <strong>${whenLine(notice)}</strong>.</p>
        <p>Amount: <strong>${amount}</strong></p>
        <p><a href="${url}">Pay now</a></p>
        <p>You can also pay on site if you prefer.</p>
        ${signature()}
      `,
        }
      : {
          subject: `Betallänk — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Här är betallänken för din bokning <strong>${whenLine(notice)}</strong>.</p>
        <p>Belopp: <strong>${amount}</strong></p>
        <p><a href="${url}">Betala nu</a></p>
        <p>Du kan också betala på plats om du hellre vill det.</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

export async function notifyBookingConfirmed(
  notice: CustomerNotice & { amountOre: number; address: string }
): Promise<void> {
  const locale = localeOf(notice);
  const amount = escapeHtml(formatOre(notice.amountOre));
  const address = escapeHtml(notice.address);
  const service = escapeHtml(productName(notice.serviceId, locale));

  const copy =
    locale === "en"
      ? {
          subject: `Booking confirmed — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Thank you, your slot is booked.</p>
        <p>Service: <strong>${service}</strong></p>
        <p><strong>${whenLine(notice)}</strong></p>
        <p>Price: <strong>${amount}</strong> incl. VAT</p>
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
        <p>Pris: <strong>${amount}</strong> inkl. moms</p>
        <p>Du betalar ingenting nu. Betalningen sker när vi är klara med jobbet och du har sett resultatet.</p>
        <p>Vi kommer till dig på:<br/>${address}</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

export async function notifyPaymentReceipt(
  notice: CustomerNotice & { amountOre: number; address: string }
): Promise<void> {
  const locale = localeOf(notice);
  const amount = escapeHtml(formatOre(notice.amountOre));
  // 899 kr is VAT-inclusive; Swedish moms on this service is 25%.
  const vat = escapeHtml(formatOre(Math.round(notice.amountOre * 0.2)));
  const address = escapeHtml(notice.address);
  const service = escapeHtml(productName(notice.serviceId, locale));

  const copy =
    locale === "en"
      ? {
          subject: `Payment received — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Thank you, your payment is confirmed and your slot is booked.</p>
        <p>Service: <strong>${service}</strong></p>
        <p><strong>${whenLine(notice)}</strong></p>
        <p>Paid: <strong>${amount}</strong> (of which VAT 25%: ${vat})</p>
        <p>We come to you at:<br/>${address}</p>
        ${signature()}
      `,
        }
      : {
          subject: `Betalning mottagen — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Tack! Din betalning är bekräftad och tiden är bokad.</p>
        <p>Tjänst: <strong>${service}</strong></p>
        <p><strong>${whenLine(notice)}</strong></p>
        <p>Betalt: <strong>${amount}</strong> (varav moms 25%: ${vat})</p>
        <p>Vi kommer till dig på:<br/>${address}</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

export async function notifyRefund(
  notice: CustomerNotice & { amountOre: number }
): Promise<void> {
  const locale = localeOf(notice);
  const amount = escapeHtml(formatOre(notice.amountOre));

  const copy =
    locale === "en"
      ? {
          subject: `Refund issued — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>We have refunded <strong>${amount}</strong> for your booking on ${whenLine(notice)}.</p>
        <p>Card refunds usually take a few business days; Swish refunds arrive within minutes.</p>
        ${signature()}
      `,
        }
      : {
          subject: `Återbetalning genomförd — ${BRAND} ${notice.date} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Vi har återbetalat <strong>${amount}</strong> för din bokning ${whenLine(notice)}.</p>
        <p>Kortåterbetalningar tar oftast några bankdagar, Swish-återbetalningar kommer inom några minuter.</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

export async function notifyReminder(
  notice: CustomerNotice & { address: string }
): Promise<void> {
  const locale = localeOf(notice);
  const address = escapeHtml(notice.address);

  const copy =
    locale === "en"
      ? {
          subject: `Reminder: we see you tomorrow — ${BRAND} ${notice.time}`,
          html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>A reminder about your headlight restoration tomorrow.</p>
        <p><strong>${whenLine(notice)}</strong></p>
        <p>We come to you at:<br/>${address}</p>
        <p>Please make sure the car is accessible and parked outside. If anything has changed, call ${escapeHtml(
          CONTACT_PHONE_DISPLAY
        )}.</p>
        ${signature()}
      `,
        }
      : {
          subject: `Påminnelse: vi ses imorgon — ${BRAND} ${notice.time}`,
          html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>En påminnelse om din strålkastarpolering imorgon.</p>
        <p><strong>${whenLine(notice)}</strong></p>
        <p>Vi kommer till dig på:<br/>${address}</p>
        <p>Se gärna till att bilen står tillgänglig utomhus. Har något ändrats, ring ${escapeHtml(
          CONTACT_PHONE_DISPLAY
        )}.</p>
        ${signature()}
      `,
        };

  await sendToCustomer(notice, copy);
}

/**
 * Post-job thank-you with the direct Google review link. Exported on its own
 * so admin Settings can show the exact wording before the email is switched
 * on. Every completed job gets the same message: Google's review policy
 * forbids asking only the customers you expect to be happy.
 */
export function reviewRequestCopy(notice: {
  name: string;
  locale: string;
}): { subject: string; html: string } {
  const locale = localeOf(notice);
  const url = escapeHtml(GOOGLE_WRITE_REVIEW_URL);
  const phone = escapeHtml(CONTACT_PHONE_DISPLAY);

  return locale === "en"
    ? {
        subject: `Thank you for choosing us — ${BRAND}`,
        html: `
        <p>Hi ${escapeHtml(notice.name)},</p>
        <p>Thank you for choosing us! We hope you are happy with the result.</p>
        <p>Do you have a minute? A Google review means a lot to a small business like ours and helps other drivers find us.</p>
        <p><a href="${url}">Leave a review on Google</a></p>
        <p>If anything is not right, call ${phone} or reply to this email.</p>
        ${signature()}
      `,
      }
    : {
        subject: `Tack för att du anlitade oss — ${BRAND}`,
        html: `
        <p>Hej ${escapeHtml(notice.name)},</p>
        <p>Tack för att du anlitade oss! Vi hoppas att du är nöjd med resultatet.</p>
        <p>Har du en minut över? Ett omdöme på Google betyder mycket för ett litet företag som vårt och hjälper andra bilägare att hitta oss.</p>
        <p><a href="${url}">Lämna ett omdöme på Google</a></p>
        <p>Är något inte som det ska, ring ${phone} eller svara på det här mejlet.</p>
        ${signature()}
      `,
      };
}

/** Resolves to whether Gmail accepted the message, so the caller can retry. */
export async function notifyReviewRequest(
  notice: CustomerNotice
): Promise<boolean> {
  return sendToCustomer(notice, reviewRequestCopy(notice));
}

/**
 * Owner-facing alert, always in Swedish. Web bookings reach here from the
 * Stripe webhook rather than the booking form, because a booking only becomes
 * real once it is paid.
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
}): Promise<void> {
  const mailbox = process.env.GMAIL_USER ?? BOOKING_MAILBOX;
  const heading =
    notice.source === "web"
      ? "Ny bokning via webbplatsen. Kunden betalar efter utfört jobb."
      : "Bokning inlagd från admin.";
  const title = notice.source === "web" ? "Ny bokning" : "Manuell bokning";

  const lines = [
    `Namn: ${escapeHtml(notice.name)}`,
    `Tjänst: ${escapeHtml(productName(notice.serviceId, "sv"))}`,
    `Telefon: ${escapeHtml(notice.phone)}`,
    notice.email ? `E-post: ${escapeHtml(notice.email)}` : null,
    `Adress: ${escapeHtml(notice.address)}`,
    typeof notice.amountOre === "number"
      ? `Pris: ${escapeHtml(formatOre(notice.amountOre))}`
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
        <p>Ny bokning via ${escapeHtml(SMOOTHERLY_FROM_NAME)} (ingen Stripe-betalning).</p>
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
