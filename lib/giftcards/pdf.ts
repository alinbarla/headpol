/**
 * The gift card PDF: one landscape page in gift-card proportions (85.6 × 54),
 * the site's dark look (#111, beam yellow #fff326). Pure JS (pdf-lib + qrcode),
 * no "server-only" and relative imports only, so it runs on Vercel's Node
 * runtime and in the sample script (docs/sales-tools/render-samples.ts).
 *
 * Standard PDF fonts use WinAnsi, which covers Swedish (åäöÅÄÖé). Anything the
 * font cannot draw (emoji, other scripts) is replaced before drawing, because
 * pdf-lib throws on unencodable text and the recipient/message are typed by
 * customers.
 */

import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
  setCharacterSpacing,
  type RGB,
} from "pdf-lib";
import QRCode from "qrcode";
import { CONTACT_PHONE_DISPLAY } from "../booking";
import type { GiftCardKind } from "./types";

export type GiftCardPdfInput = {
  code: string;
  kind: GiftCardKind;
  value_ore: number;
  balance_ore?: number | null;
  /** Giveaway: the giver's first name is printed ("Från: Åsa"). */
  owner_name?: string | null;
  recipient_name?: string | null;
  message?: string | null;
  expires_at: string | null;
};

export type GiftCardPdfOptions = {
  /** Site origin without trailing slash, e.g. SITE_URL from lib/seo.ts. */
  siteUrl: string;
};

const W = 680;
const H = 429;
const M = 36;

const BG = hex("#111111");
const YELLOW = hex("#fff326");
const WHITE = hex("#ffffff");
const MUTED = hex("#a3a3a3");
const SOFT = hex("#d4d4d4");
const LINE = hex("#2a2a2a");
const INK = hex("#111111");

const SUBTITLE: Record<GiftCardKind, string> = {
  giveaway: "Ge bort-kort · en gåva från en vän",
  paid: "Strålkastarpolering hemma hos dig",
  reward: "Tack-kort · en gåva från oss till dig",
};

const FOOTNOTE: Record<GiftCardKind, string> = {
  giveaway: "Ge bort-kortet gäller för nya kunder och kan inte användas av den som fick det att ge bort.",
  paid: "Gäller alla våra tjänster. Det som blir kvar av värdet finns kvar på kortet till nästa gång.",
  reward: "Gäller alla våra tjänster, till exempel PPF-skydd för nypolerade strålkastare. Kan ges vidare.",
};

export function giftCardUrl(siteUrl: string, code: string): string {
  return `${siteUrl.replace(/\/$/, "")}/presentkort#kod=${encodeURIComponent(code)}`;
}

export function giftCardPdfFilename(code: string): string {
  return `presentkort-${code}.pdf`;
}

/** Swedish long date in Stockholm time, e.g. "7 juni 2027". */
export function formatExpirySv(expiresAt: string | null): string | null {
  if (!expiresAt) return null;
  return new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Stockholm",
  }).format(new Date(expiresAt));
}

const ODD_SPACES = new RegExp(`[${String.fromCharCode(0x00a0, 0x202f, 0x2009)}]`, "g");

/** "1 500" with a plain space (no NBSP) so every font can draw it. */
export function formatKronor(ore: number): string {
  const kronor = ore / 100;
  const text = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: ore % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(kronor);
  return text.replace(ODD_SPACES, " ");
}

export async function renderGiftCardPdf(
  card: GiftCardPdfInput,
  options: GiftCardPdfOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Presentkort ${card.code}`);
  doc.setAuthor("Strålkastarpolering");
  doc.setCreator("Strålkastarpolering");
  doc.setProducer("Strålkastarpolering");
  doc.setSubject("Presentkort");
  doc.setLanguage("sv-SE");

  const fonts = {
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    regular: await doc.embedFont(StandardFonts.Helvetica),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
    mono: await doc.embedFont(StandardFonts.CourierBold),
  };

  const page = doc.addPage([W, H]);
  const url = giftCardUrl(options.siteUrl, card.code);
  const host = siteHost(options.siteUrl);

  // Background, frame and two soft headlight beams behind the content.
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: BG });
  page.drawSvgPath(`M ${W + 30} 70 L -20 150 L -20 470 Z`, {
    x: 0,
    y: H,
    color: YELLOW,
    opacity: 0.045,
  });
  page.drawSvgPath(`M ${W + 30} 70 L -20 230 L -20 360 Z`, {
    x: 0,
    y: H,
    color: YELLOW,
    opacity: 0.05,
  });
  roundedRect(page, 10, 10, W - 20, H - 20, 18, { borderColor: LINE, borderWidth: 1 });

  // Header: wordmark, short accent bar.
  const top = H - M - 6;
  text(page, "STRÅLKASTARPOLERING", fonts.bold, 11, M, top, YELLOW, 2.4);
  const hostWidth = fonts.regular.widthOfTextAtSize(safe(host, fonts.regular), 9);
  text(page, host, fonts.regular, 9, W - M - hostWidth, top + 1, MUTED);
  page.drawRectangle({ x: M, y: top - 14, width: 44, height: 2.5, color: YELLOW });

  // Title, subtitle.
  text(page, "PRESENTKORT", fonts.bold, 32, M, top - 58, WHITE, 3);
  text(page, SUBTITLE[card.kind], fonts.regular, 12, M, top - 80, SOFT);

  // Value: big number, smaller "kr".
  const amount = formatKronor(card.value_ore);
  const valueSize = amount.length > 5 ? 70 : 88;
  const valueY = top - 168;
  text(page, amount, fonts.bold, valueSize, M - 3, valueY, YELLOW);
  const amountWidth = fonts.bold.widthOfTextAtSize(amount, valueSize);
  text(page, "kr", fonts.bold, 34, M - 3 + amountWidth + 10, valueY, YELLOW);

  const leftWidth = W - 2 * M - 170;
  let cursor = valueY - 28;
  const balance = card.balance_ore;
  if (typeof balance === "number" && balance >= 0 && balance < card.value_ore) {
    text(page, `Kvar på kortet: ${formatKronor(balance)} kr`, fonts.bold, 11, M, cursor, WHITE);
    cursor -= 18;
  }

  if (card.kind === "giveaway") {
    const from = card.owner_name?.trim().split(/\s+/)[0];
    if (from) {
      text(page, fitLine(`Från: ${from}`, fonts.bold, 13, leftWidth), fonts.bold, 13, M, cursor, WHITE);
      cursor -= 17;
    }
    text(page, `Värt ${amount} kr på din första strålkastarpolering hos oss.`, fonts.italic, 11, M, cursor, SOFT);
    cursor -= 14;
  } else if (card.kind === "reward") {
    text(page, "Tack för att du tipsade om oss!", fonts.italic, 11, M, cursor, SOFT);
    cursor -= 14;
  }

  // Recipient and message (customer text: sanitised and wrapped).
  if (card.recipient_name?.trim()) {
    const line = fitLine(`Till: ${card.recipient_name.trim()}`, fonts.bold, 13, leftWidth);
    text(page, line, fonts.bold, 13, M, cursor, WHITE);
    cursor -= 17;
  }
  if (card.message?.trim()) {
    const lines = wrap(card.message.trim(), fonts.italic, 11, leftWidth, 3);
    for (const line of lines) {
      text(page, line, fonts.italic, 11, M, cursor, SOFT);
      cursor -= 14;
    }
  }

  // Code box and expiry.
  const boxY = M + 40;
  const boxW = 232;
  text(page, "KOD", fonts.bold, 8, M, boxY + 48, MUTED, 1.6);
  roundedRect(page, M, boxY, boxW, 40, 8, { borderColor: YELLOW, borderWidth: 1.2 });
  const codeWidth = fonts.mono.widthOfTextAtSize(card.code, 22);
  text(page, card.code, fonts.mono, 22, M + (boxW - codeWidth) / 2, boxY + 13, WHITE);

  const expiry = formatExpirySv(card.expires_at);
  if (expiry) {
    const ex = M + boxW + 22;
    text(page, "GILTIGT T.O.M.", fonts.bold, 8, ex, boxY + 48, MUTED, 1.6);
    text(page, expiry, fonts.bold, 15, ex, boxY + 14, WHITE);
  }

  // How to use it, across the bottom.
  const how = `Så använder du kortet: boka på ${host} och skriv koden när du bokar, eller ring ${CONTACT_PHONE_DISPLAY}.`;
  text(page, fitLine(how, fonts.regular, 8.5, W - 2 * M), fonts.regular, 8.5, M, M + 12, SOFT);
  text(page, fitLine(FOOTNOTE[card.kind], fonts.regular, 8, W - 2 * M), fonts.regular, 8, M, M, MUTED);

  // QR code: dark on white with a quiet zone (inverted codes scan badly).
  const qrBox = 136;
  const qrX = W - M - qrBox;
  const qrY = 168;
  roundedRect(page, qrX, qrY, qrBox, qrBox, 10, { color: WHITE });
  drawQr(page, url, qrX + 10, qrY + 10, qrBox - 20);
  const caption = "Skanna och boka";
  const captionWidth = fonts.bold.widthOfTextAtSize(caption, 9);
  text(page, caption, fonts.bold, 9, qrX + (qrBox - captionWidth) / 2, qrY - 16, YELLOW);

  return doc.save();
}

// -- drawing helpers ----------------------------------------------------------

function hex(value: string): RGB {
  const n = Number.parseInt(value.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function siteHost(siteUrl: string): string {
  try {
    return new URL(siteUrl).host.replace(/^www\./, "");
  } catch {
    return "stralkastarpolering.se";
  }
}

// Built from code points so no invisible characters live in the source.
const REPLACEMENTS = new Map<number, string>([
  [0x2018, "'"],
  [0x2019, "'"],
  [0x201a, ","],
  [0x201c, '"'],
  [0x201d, '"'],
  [0x201e, '"'],
  [0x2212, "-"],
  [0x2010, "-"],
  [0x2011, "-"],
  [0x00a0, " "],
  [0x202f, " "],
  [0x2009, " "],
  [0x0009, " "],
]);

/** Letters NFD cannot split into base + mark. */
const FOLD = new Map<number, string>([
  [0x0141, "L"],
  [0x0142, "l"],
  [0x0110, "D"],
  [0x0111, "d"],
  [0x0131, "i"],
]);

const COMBINING_MARKS = new RegExp(
  `[${String.fromCharCode(0x0300)}-${String.fromCharCode(0x036f)}]`,
  "g"
);

const charsetCache = new WeakMap<PDFFont, Set<number>>();

/**
 * Text the font can encode: NFC (so a decomposed "å" becomes one character),
 * typographic look-alikes mapped, everything else dropped.
 */
export function safe(value: string, font: PDFFont): string {
  let charset = charsetCache.get(font);
  if (!charset) {
    charset = new Set(font.getCharacterSet());
    charsetCache.set(font, charset);
  }
  let out = "";
  for (const raw of value.normalize("NFC")) {
    const point = raw.codePointAt(0) ?? 0;
    const char = REPLACEMENTS.get(point) ?? raw;
    if (char === "\n") {
      out += "\n";
      continue;
    }
    if (charset.has(char.codePointAt(0) ?? 0)) {
      out += char;
      continue;
    }
    // Fall back to the base letter (ł → l, ő → o) before dropping it.
    const base = FOLD.get(point) ?? char.normalize("NFD").replace(COMBINING_MARKS, "");
    if (base && [...base].every((c) => charset.has(c.codePointAt(0) ?? 0))) out += base;
  }
  return out.replace(/ {2,}/g, " ");
}

function text(
  page: PDFPage,
  value: string,
  font: PDFFont,
  size: number,
  x: number,
  y: number,
  color: RGB,
  spacing = 0
) {
  const clean = safe(value, font);
  if (!clean.trim()) return;
  if (spacing) page.pushOperators(setCharacterSpacing(spacing));
  page.drawText(clean, { x, y, size, font, color });
  if (spacing) page.pushOperators(setCharacterSpacing(0));
}

/** One line cut with an ellipsis to fit `maxWidth`. */
function fitLine(value: string, font: PDFFont, size: number, maxWidth: number): string {
  let line = safe(value, font).replace(/\n/g, " ");
  if (font.widthOfTextAtSize(line, size) <= maxWidth) return line;
  while (line.length > 1 && font.widthOfTextAtSize(`${line}…`, size) > maxWidth) {
    line = line.slice(0, -1);
  }
  return `${line.trimEnd()}…`;
}

/** Word wrap (honours line breaks), at most `maxLines`, ellipsis when cut. */
function wrap(
  value: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  let truncated = false;
  for (const paragraph of safe(value, font).split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ").filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = font.widthOfTextAtSize(word, size) <= maxWidth ? word : fitLine(word, font, size, maxWidth);
    }
    lines.push(line);
  }
  if (lines.length > maxLines) {
    truncated = true;
    lines.length = maxLines;
  }
  if (truncated) {
    lines[maxLines - 1] = fitLine(`${lines[maxLines - 1]}…`, font, size, maxWidth);
  }
  return lines.filter((line, index) => line || index < lines.length - 1);
}

function roundedRect(
  page: PDFPage,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  style: { color?: RGB; borderColor?: RGB; borderWidth?: number }
) {
  // drawSvgPath uses SVG's y-down space from the given origin (top-left here).
  const path = [
    `M ${r} 0`,
    `H ${w - r}`,
    `Q ${w} 0 ${w} ${r}`,
    `V ${h - r}`,
    `Q ${w} ${h} ${w - r} ${h}`,
    `H ${r}`,
    `Q 0 ${h} 0 ${h - r}`,
    `V ${r}`,
    `Q 0 0 ${r} 0`,
    "Z",
  ].join(" ");
  page.drawSvgPath(path, { x, y: y + h, ...style });
}

function drawQr(page: PDFPage, value: string, x: number, y: number, size: number) {
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const quiet = 2;
  const cell = size / (count + quiet * 2);
  for (let row = 0; row < count; row++) {
    let col = 0;
    while (col < count) {
      if (!qr.modules.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < count && qr.modules.get(row, col)) col++;
      page.drawRectangle({
        x: x + (quiet + start) * cell,
        // Row 0 is the top of the symbol; PDF y grows upwards.
        y: y + size - (quiet + row + 1) * cell,
        width: (col - start) * cell + 0.15,
        height: cell + 0.15,
        color: INK,
      });
    }
  }
}
