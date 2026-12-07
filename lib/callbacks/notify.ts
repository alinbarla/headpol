import "server-only";

import { escapeHtml, sendOwnerMail } from "@/lib/bookingNotify";
import { phoneHref, whenLabelEn } from "@/lib/callbacks/shared";
import {
  CALLBACK_MAIL_HOURLY_MAX,
  CALLBACK_PUSH_HOURLY_MAX,
  countRecentAll,
  type CallbackRow,
} from "@/lib/callbacks/store";
import { pushToOwner } from "@/lib/push";

const ADMIN_ORIGIN = (() => {
  const host = process.env.ADMIN_HOST?.trim() || "admin.stralkastarpolering.se";
  return `https://${host}`;
})();

/** Visitor text is shown as text only: links are removed, lines collapsed. */
function plain(text: string, max: number): string {
  return text
    .replace(/https?:\/\/\S+/gi, "[link removed]")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, max);
}

/**
 * A visitor asked Teo to call: a push to his phone and an email. Runs after
 * the response (after()); every failure is logged and swallowed, so the
 * visitor's request never fails because of it.
 */
export async function notifyCallback(row: CallbackRow): Promise<void> {
  const name = row.name ? plain(row.name, 60) : "";
  const headline = `Call back: ${name ? `${name} ` : ""}${row.phone}`;
  const when = whenLabelEn(row.preferred_time);
  const topic = row.topic ? plain(row.topic, 300) : "";

  // Requests from everyone in the last hour, this one included. Unknown
  // (database hiccup) counts as quiet: one request still reaches Teo.
  let recent = 0;
  try {
    recent = await countRecentAll();
  } catch (error) {
    console.error("[callback] count failed", error instanceof Error ? error.message.slice(0, 200) : error);
  }

  try {
    if (recent <= CALLBACK_PUSH_HOURLY_MAX) {
      await pushToOwner({
        title: headline,
        body: [when, topic].filter(Boolean).join(" · ").slice(0, 160),
        url: "/callbacks",
        tag: `callback-${row.id}`,
      });
    } else if (recent === CALLBACK_PUSH_HOURLY_MAX + 1) {
      // Once, when the cap is first crossed: one summary instead of a flood.
      await pushToOwner({
        title: "Many callback requests",
        body: `More than ${CALLBACK_PUSH_HOURLY_MAX} in the last hour. Further ones this hour are only listed in Callbacks.`,
        url: "/callbacks",
        tag: "callback-flood",
      });
    }
  } catch (error) {
    console.error("[callback] push failed", error instanceof Error ? error.message.slice(0, 200) : error);
  }

  try {
    // A burst of requests can't flood the Gmail account that sends booking mail.
    if (recent > CALLBACK_MAIL_HOURLY_MAX) return;
    const lines = [
      name ? `Name: ${escapeHtml(name)}` : null,
      `Phone: <a href="${escapeHtml(phoneHref(row.phone))}">${escapeHtml(row.phone)}</a>`,
      `When: ${escapeHtml(when)}`,
      topic ? `About: ${escapeHtml(topic)}` : null,
      row.page ? `Page: ${escapeHtml(row.page)}` : null,
      `From: ${row.source === "chat" ? "the chat menu" : "the website button"}`,
    ].filter(Boolean);
    await sendOwnerMail({
      subject: headline.slice(0, 120),
      html: `
        <p>A visitor asked you to call them back.</p>
        <p>${lines.join("<br/>")}</p>
        <p><a href="${ADMIN_ORIGIN}/callbacks">Open Callbacks in the admin</a> to mark it Called, No answer, Booked or Closed.</p>
      `,
    });
  } catch (error) {
    console.error("[callback] email failed", error instanceof Error ? error.message.slice(0, 200) : error);
  }
}

/** Requests from everyone in the last hour (this one included); unknown counts as quiet. */
async function recentCount(): Promise<number> {
  try {
    return await countRecentAll();
  } catch (error) {
    console.error("[business] count failed", error instanceof Error ? error.message.slice(0, 200) : error);
    return 0;
  }
}

/**
 * A company sent the /foretag quote form: a push "Business request: <company>"
 * and an email with every field. Runs after the response; failures are
 * logged and swallowed. No email goes to the visitor.
 */
export async function notifyBusinessRequest(row: CallbackRow): Promise<void> {
  const company = row.company ? plain(row.company, 80) : "Unknown company";
  const name = row.name ? plain(row.name, 60) : "";
  const cars = typeof row.fleet_size === "number" ? `${row.fleet_size} ${row.fleet_size === 1 ? "car" : "cars"}` : "";
  const message = row.message ? plain(row.message, 1500) : "";
  const email = row.email ? plain(row.email, 200) : "";
  const headline = `Business request: ${company}`;

  const recent = await recentCount();

  try {
    if (recent <= CALLBACK_PUSH_HOURLY_MAX) {
      await pushToOwner({
        title: headline.slice(0, 100),
        body: [cars, name, row.phone].filter(Boolean).join(" · ").slice(0, 160),
        url: "/callbacks?filter=business",
        tag: `business-${row.id}`,
      });
    } else if (recent === CALLBACK_PUSH_HOURLY_MAX + 1) {
      await pushToOwner({
        title: "Many callback requests",
        body: `More than ${CALLBACK_PUSH_HOURLY_MAX} in the last hour. Further ones this hour are only listed in Callbacks.`,
        url: "/callbacks",
        tag: "callback-flood",
      });
    }
  } catch (error) {
    console.error("[business] push failed", error instanceof Error ? error.message.slice(0, 200) : error);
  }

  try {
    if (recent > CALLBACK_MAIL_HOURLY_MAX) return;
    const lines = [
      `Company: ${escapeHtml(company)}`,
      name ? `Contact: ${escapeHtml(name)}` : null,
      `Phone: <a href="${escapeHtml(phoneHref(row.phone))}">${escapeHtml(row.phone)}</a>`,
      email ? `Email: ${escapeHtml(email)}` : null,
      cars ? `Fleet: ${escapeHtml(cars)}` : null,
      row.page ? `Page: ${escapeHtml(row.page)}` : null,
    ].filter(Boolean);
    await sendOwnerMail({
      subject: headline.slice(0, 120),
      html: `
        <p>A company asked for a fleet quote on the business page (/foretag). The page promises one price for the whole fleet as a quote, and no response time.</p>
        <p>${lines.join("<br/>")}</p>
        ${message ? `<p>Message:<br/>${escapeHtml(message)}</p>` : ""}
        <p><a href="${ADMIN_ORIGIN}/callbacks?filter=business">Open Callbacks in the admin</a> to mark it Called, No answer, Booked or Closed.</p>
      `,
    });
  } catch (error) {
    console.error("[business] email failed", error instanceof Error ? error.message.slice(0, 200) : error);
  }
}
