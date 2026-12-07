/**
 * Swedish gift card emails (HTML + plain text), one per kind. Pure: relative
 * imports only and no "server-only", so docs/sales-tools/render-samples.ts can
 * write the samples without a database or mail server.
 */

import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "../booking";
import { formatExpirySv, formatKronor, giftCardPdfFilename } from "./pdf";
import type { GiftCardKind } from "./types";

export type GiftCardEmailInput = {
  code: string;
  kind: GiftCardKind;
  value_ore: number;
  balance_ore?: number | null;
  owner_name?: string | null;
  recipient_name?: string | null;
  message?: string | null;
  expires_at: string | null;
};

export type GiftCardEmailOptions = {
  siteUrl: string;
  /** Giveaway / paid: the thank-you card the owner gets when the card is used (null = rewards off). */
  rewardValueOre?: number | null;
  /** Reward: the kind of card that earned it (wording "du gav bort" / "du köpte"). */
  parentKind?: GiftCardKind | null;
};

export type GiftCardEmail = {
  subject: string;
  html: string;
  text: string;
  filename: string;
};

const BRAND = "Strålkastarpolering";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function firstName(name: string | null | undefined): string | null {
  const first = name?.trim().split(/\s+/)[0];
  return first ? first.slice(0, 40) : null;
}

function kr(ore: number): string {
  return `${formatKronor(ore)} kr`;
}

function hostOf(siteUrl: string): string {
  try {
    return new URL(siteUrl).host.replace(/^www\./, "");
  } catch {
    return "stralkastarpolering.se";
  }
}

type Copy = {
  subject: string;
  preheader: string;
  label: string;
  /** Paragraphs before the card block (plain text; escaped when rendered). */
  intro: string[];
  bullets?: string[];
  /** Paragraphs after the card block. */
  outro: string[];
};

function copyFor(card: GiftCardEmailInput, options: GiftCardEmailOptions): Copy {
  const value = kr(card.value_ore);
  const host = hostOf(options.siteUrl);
  // The thank-you card is never worth more than what the card took off the
  // friend's job (lib/giftcards/rules.ts rewardValueFor), so at most the card value.
  const reward =
    options.rewardValueOre && options.rewardValueOre > 0
      ? kr(Math.min(options.rewardValueOre, card.value_ore))
      : null;
  const howTo = `boka på ${host} och skriv koden när du bokar, eller ring ${CONTACT_PHONE_DISPLAY}.`;

  if (card.kind === "giveaway") {
    return {
      subject: `Tack! Här är ${value} att ge bort till en vän`,
      preheader: `Ge bort-kortet ger en vän ${value} rabatt på sin första strålkastarpolering.`,
      label: "Ge bort-kort",
      intro: [
        "Tack för att du valde oss. Vi hoppas att du är nöjd med dina strålkastare!",
        `Här är ett Ge bort-kort värt ${value}. Ge det till en vän, en kollega eller en granne med gulnade strålkastare. De får ${value} rabatt på sin första polering.`,
        ...(reward
          ? [`När din vän har fått sina strålkastare polerade skickar vi ett Tack-kort på ${reward} till dig. Ge ${value}, få ${reward}.`]
          : []),
      ],
      outro: [
        `Så ger du bort det: skicka vidare PDF:en i bilagan, eller bara koden. Din vän bokar på ${host} och skriver koden i bokningen, eller ringer ${CONTACT_PHONE_DISPLAY}.`,
        "Kortet gäller för nya kunder, så du kan inte använda det själv.",
      ],
    };
  }

  if (card.kind === "paid") {
    const recipient = card.recipient_name?.trim();
    return {
      subject: `Ditt presentkort på ${value}`,
      preheader: `Presentkortet finns som PDF i bilagan. Koden är ${card.code}.`,
      label: "Presentkort",
      intro: [
        "Tack för att du köpte ett presentkort hos oss!",
        recipient
          ? `Här är presentkortet till ${recipient}. Det finns som PDF i bilagan, så du kan skriva ut det eller skicka det vidare.`
          : "Här är presentkortet. Det finns som PDF i bilagan, så du kan skriva ut det eller skicka det vidare.",
      ],
      outro: [
        `Så används det: ${howTo}`,
        "Kortet gäller alla våra tjänster. Blir något av värdet kvar finns det kvar på kortet till nästa gång.",
        ...(reward
          ? [`När presentkortet har använts skickar vi ett Tack-kort på upp till ${reward} till dig som tack (högst det belopp kortet drog av på jobbet).`]
          : []),
      ],
    };
  }

  const gaveAway = options.parentKind === "paid" ? "Presentkortet du köpte" : "Kortet du gav bort";
  return {
    subject: `Tack för tipset! Här är ditt Tack-kort på ${value}`,
    preheader: `${gaveAway} har använts. Här är ${value} som tack.`,
    label: "Tack-kort",
    intro: [
      `${gaveAway} har just använts, och ännu en bil har fått klara strålkastare. Tack för att du tipsade om oss!`,
      `Som tack får du ett Tack-kort på ${value}. Några idéer:`,
    ],
    bullets: [
      "PPF-skydd för dina polerade strålkastare, så håller de sig klara längre",
      "Familjens andra bil",
      "Ge det vidare till någon som behöver det",
    ],
    outro: [`Så används det: ${howTo}`],
  };
}

export function buildGiftCardEmail(
  card: GiftCardEmailInput,
  options: GiftCardEmailOptions
): GiftCardEmail {
  const copy = copyFor(card, options);
  const name = firstName(card.owner_name);
  const greeting = name ? `Hej ${name},` : "Hej,";
  const expiry = formatExpirySv(card.expires_at);
  const value = kr(card.value_ore);
  const balance =
    typeof card.balance_ore === "number" && card.balance_ore < card.value_ore
      ? kr(Math.max(0, card.balance_ore))
      : null;
  const message = card.kind === "paid" ? card.message?.trim() || null : null;
  const site = options.siteUrl.replace(/\/$/, "");
  const filename = giftCardPdfFilename(card.code);

  const p = (value: string) =>
    `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#1f1f1f;">${escapeHtml(value)}</p>`;

  const bulletsHtml = copy.bullets?.length
    ? `<ul style="margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.55;color:#1f1f1f;">${copy.bullets
        .map((item) => `<li style="margin:0 0 4px;">${escapeHtml(item)}</li>`)
        .join("")}</ul>`
    : "";

  const cardBlock = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;border-collapse:separate;">
  <tr>
    <td bgcolor="#111111" style="background:#111111;border-radius:14px;padding:22px 24px;">
      <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#fff326;">${escapeHtml(BRAND)} · ${escapeHtml(copy.label)}</div>
      <div style="margin-top:10px;font-size:44px;line-height:1.05;font-weight:800;color:#fff326;">${escapeHtml(value)}</div>
      ${balance ? `<div style="margin-top:4px;font-size:13px;color:#d4d4d4;">Kvar på kortet: ${escapeHtml(balance)}</div>` : ""}
      ${card.recipient_name?.trim() ? `<div style="margin-top:10px;font-size:14px;color:#ffffff;">Till: ${escapeHtml(card.recipient_name.trim())}</div>` : ""}
      ${message ? `<div style="margin-top:6px;font-size:14px;font-style:italic;color:#d4d4d4;white-space:pre-line;">${escapeHtml(message)}</div>` : ""}
      <div style="margin-top:16px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#a3a3a3;">Kod</div>
      <div style="margin-top:4px;display:inline-block;border:1px solid #fff326;border-radius:8px;padding:8px 14px;font-family:'Courier New',Courier,monospace;font-size:22px;font-weight:700;letter-spacing:1px;color:#ffffff;">${escapeHtml(card.code)}</div>
      ${expiry ? `<div style="margin-top:12px;font-size:13px;color:#d4d4d4;">Giltigt t.o.m. <strong style="color:#ffffff;">${escapeHtml(expiry)}</strong></div>` : ""}
    </td>
  </tr>
</table>`;

  const button = `
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
  <tr>
    <td bgcolor="#fff326" style="background:#fff326;border-radius:999px;">
      <a href="${escapeHtml(`${site}/presentkort#kod=${encodeURIComponent(card.code)}`)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:700;color:#111111;text-decoration:none;">Boka med koden</a>
    </td>
  </tr>
</table>`;

  const html = `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(copy.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Helvetica,Arial,sans-serif;">
<span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;mso-hide:all;">${escapeHtml(copy.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f4f5" style="background:#f4f4f5;">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;">
        <tr>
          <td style="padding:28px 28px 8px;">
            ${p(greeting)}
            ${copy.intro.map(p).join("\n            ")}
            ${bulletsHtml}
            ${cardBlock}
            ${button}
            ${copy.outro.map(p).join("\n            ")}
            <p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#6b6b6b;">Presentkortet finns som PDF i bilagan (${escapeHtml(filename)}).</p>
          </td>
        </tr>
        <tr>
          <td style="padding:18px 28px 26px;border-top:1px solid #ececec;font-size:13px;line-height:1.5;color:#6b6b6b;">
            ${escapeHtml(BRAND)}<br>
            <a href="mailto:${escapeHtml(CONTACT_EMAIL)}" style="color:#6b6b6b;">${escapeHtml(CONTACT_EMAIL)}</a> · ${escapeHtml(CONTACT_PHONE_DISPLAY)}<br>
            <a href="${escapeHtml(site)}" style="color:#6b6b6b;">${escapeHtml(hostOf(site))}</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const textLines = [
    greeting,
    "",
    ...copy.intro.flatMap((line) => [line, ""]),
    ...(copy.bullets?.length ? [...copy.bullets.map((item) => `- ${item}`), ""] : []),
    `${copy.label}: ${value}`,
    ...(balance ? [`Kvar på kortet: ${balance}`] : []),
    ...(card.recipient_name?.trim() ? [`Till: ${card.recipient_name.trim()}`] : []),
    ...(message ? [`Hälsning: ${message}`] : []),
    `Kod: ${card.code}`,
    ...(expiry ? [`Giltigt t.o.m. ${expiry}`] : []),
    `Boka med koden: ${site}/presentkort#kod=${encodeURIComponent(card.code)}`,
    "",
    ...copy.outro.flatMap((line) => [line, ""]),
    `Presentkortet finns som PDF i bilagan (${filename}).`,
    "",
    BRAND,
    `${CONTACT_EMAIL} · ${CONTACT_PHONE_DISPLAY}`,
    hostOf(site),
  ];

  return { subject: copy.subject, html, text: textLines.join("\n"), filename };
}
