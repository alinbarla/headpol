/**
 * Turns the follow-up Teo edited (plain text) into the email parts: the text
 * exactly as written, and a minimal HTML version of the same words. No
 * images, no tracking pixel, no styling beyond a readable font; links are
 * only the http(s) addresses Teo left in the text.
 *
 * Server-side only by use (escapeHtml lives next to nodemailer), but a pure
 * function, so the sample script can render it.
 */

import { escapeHtml } from "@/lib/bookingNotify";

export type FollowupEmailParts = { subject: string; html: string; text: string };

/** CRLF to LF, trailing spaces off each line, at most one blank line in a row. */
export function normalizeFollowupBody(body: string): string {
  return body
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** One line, collapsed spaces. Header injection is impossible after this. */
export function normalizeFollowupSubject(subject: string): string {
  return subject.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
}

const URL_PATTERN = /https?:\/\/[^\s<>"]+/g;

/** Escapes a line, then wraps http(s) addresses in links. */
function lineToHtml(line: string): string {
  let html = "";
  let last = 0;
  for (const match of line.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    // Sentence punctuation right after a URL is not part of it.
    const url = match[0].replace(/[.,;:!?)\]]+$/, "");
    html += escapeHtml(line.slice(last, start));
    const safe = escapeHtml(url);
    html += `<a href="${safe}" style="color:#111111">${safe}</a>`;
    last = start + url.length;
  }
  html += escapeHtml(line.slice(last));
  return html;
}

export function renderFollowupEmail(input: {
  subject: string;
  body: string;
}): FollowupEmailParts {
  const subject = normalizeFollowupSubject(input.subject);
  const text = normalizeFollowupBody(input.body);

  const paragraphs = text
    .split("\n\n")
    .map(
      (paragraph) =>
        `<p style="margin:0 0 14px">${paragraph.split("\n").map(lineToHtml).join("<br>")}</p>`
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="sv">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:16px;background:#ffffff">
<div style="max-width:560px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#111111">
${paragraphs}
</div>
</body>
</html>`;

  return { subject, html, text };
}
