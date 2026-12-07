# D — Leads follow-up (report)

## Done (acceptance check 11)

"Leads follow-up: owner-pressed only, editable, stamped, one per lead unless confirmed." Met:

- **Owner-pressed only.** Each row on `/admin/mail-list` has a "Send follow-up" button. It opens a dialog for that one lead. Nothing is sent until Teo presses Send. There is no bulk send, no cron and no automatic path. The only sender is `sendLeadFollowupAction`.
- **Editable.** The dialog prefills the subject and body from the Swedish template, and Teo can change both. The server validates them with zod: the subject is one line of at most 150 characters, and the body is 20–5000 characters. The recipient is shown read-only and is never a form field. The server always mails the `email` stored on the lead row.
- **Stamped.** `followup_sent_at` is claimed with a conditional update before sending. The update only matches if the row is undismissed and its stamp is still null (or still the previous stamp, for a resend). If the send throws, the previous value is put back. The row shows "Followed up <date>".
- **One per lead unless confirmed.** When a lead already has a stamp, the button reads "Send again". The dialog shows the earlier date and keeps Send disabled until "Send again anyway" is ticked. The server refuses a second send without `resend=1`.
- **Double taps and stale tabs.** The dialog posts the stamp it opened with (`seen`), and the server refuses the send if the row's stamp has moved since then. Together with the conditional claim, a double tap, two tabs, or a stale dialog can't send twice. Send is also disabled while the request is pending (`useActionState`'s `pending`).
- Other rules from the brief:
  - The action starts with `requireAdmin()` and writes `logAdminAction` entries: `leads.followup.send` with `{resend, previous_followup_at}`, and `leads.followup.failed` with `{resend}`. The audit log holds no body, no subject and no email address. The raw SMTP error goes only to `console.error` and to the toast Teo sees.
  - The lead must exist and must not be dismissed.
  - `pruneConvertedDroppedVisitors()` runs right before the lookup, so someone who booked after the page loaded gets no email. If the prune fails, the send is refused.
  - Mail goes through `sendSiteMail`, which sets reply-to to Teo (`GMAIL_USER` or teo@). It has a text part and a matching minimal HTML part, with no images, no tracking pixel and one link.
- Template (`lib/leads/followup.ts`, a pure function):
  - Greets the lead by first name. Names like "anna-karin" are tidied to "Anna-Karin". Without a usable name it opens with "Hej!".
  - Picks the service from the page they typed on, by exact first path segment: `/stralkastarpolering`, `/ppf`, `/polering-ppf`. On any other page it names no service.
  - States the current price from `lib/products.ts` (polishing price on non-service pages).
  - Says "Vi kommer till dig" and "you pay when the job is done". Both match the site copy.
  - Includes one booking link, `SITE_URL` + `bookingUrl(id)`, or `/#booking` when no service matched.
  - Gives Teo's phone (`CONTACT_PHONE_DISPLAY`) and offers to book together.
  - Ends with an opt-out line ("Vill du inte att jag hör av mig igen räcker det att du svarar på det här mejlet."), signed "Teo / Strålkastarpolering".
- The page shows the required one-line English note: "These leads typed their email under analytics consent, not marketing consent, so one personal follow-up about their unfinished booking is the limit."
- **Phone layout.** Below `md` the list is stacked cards: email with `break-all`, name with a `tel:` link, address, last seen, page, Replay, and the follow-up status and button. The table only appears from `md` up, so nothing scrolls sideways on an iPhone. The dialog is capped at `max-h-[90dvh]` and scrolls, and the textarea is capped at `45dvh` so Send stays reachable. The shadcn Input and Textarea use `text-base` (16 px) below `md`, which avoids iOS zoom.
- Everything the old table did is kept: remove selected (with confirm), select all, copy emails and CSV. The CSV now also has `followup_sent_at`.

## Files changed

- `lib/leads/followup.ts` (new): the pure, client-safe template: `buildLeadFollowup(lead, siteUrl)`, `productFromPage`, `firstNameFrom`, `followupBookingLink`, `FOLLOWUP_SUBJECT_MAX`, `FOLLOWUP_BODY_MAX`. It imports only `lib/booking` and `lib/products`. `siteUrl` is passed in because `SITE_URL` resolves from server env.
- `lib/leads/followupEmail.ts` (new): the pure `renderFollowupEmail({subject, body})`, which returns `{subject, html, text}`. It normalises line endings, collapses the subject to one line, escapes with `escapeHtml` from `lib/bookingNotify` and links only http(s) URLs. Server-side use only.
- `lib/leads/data.ts` (new, `server-only`):
  - `listLeads()` reads `listDroppedVisitors()` plus a small second query for stamped rows. If the column is missing, it returns `followupReady: false`.
  - Also `getLeadForFollowup`, `claimLeadFollowup` and `releaseLeadFollowup`.
- `app/admin/mail-list/actions.ts`: added `sendLeadFollowupAction`. The dismiss action is unchanged.
- `app/admin/mail-list/page.tsx`: now uses `listLeads()` and `LeadsTable`, passes `SITE_URL`, and shows the consent note. Until the migration has run it also shows "Follow-ups switch on once the database update for sales tools has run."
- `components/admin/leads/LeadsTable.tsx` (new): the old table's features plus the follow-up column, with cards on phones.
- `components/admin/leads/FollowupDialog.tsx` (new): the editable form and the "Send again" confirm.
- `docs/sales-tools/samples/lead-followup.html` and `lead-followup.txt` (new): the sample render.
- Not touched: `lib/analytics/droppedVisitors.ts` and `lib/analytics/types.ts`. Their select and type are unchanged, so the Home page (C) is unaffected.

## How verified

- `npx tsc --noEmit --incremental false` on the whole project: exit 0, no errors (run 2026-12-07, with the other agents' work in progress at that time).
- `npx eslint app/admin/mail-list lib/leads components/admin/leads`: exit 0, no warnings.
- Sample render:
  - The script is in the scratchpad (`render-lead-followup.mjs`, written with the Write tool). It loads the TS modules with the installed `jiti` and an `@/` alias; nothing was installed.
  - It rendered a fake lead (`anna.test@example.com`, name "anna-karin svensson", page `/ppf`) to `docs/sales-tools/samples/lead-followup.html` and `.txt`.
  - It also ran 21 checks, all passing (re-run after the double-send fix):
    - Product matching for `/ppf`, `/polering-ppf`, `/stralkastarpolering?x=1`, `/`, `/priser` and the area slug `/ppf-folie-nacka`.
    - First-name cleaning, and the "Hej!" fallback.
    - Exactly one link in both the text and the HTML; no images; no no-break spaces in the text.
    - Phone and price present.
    - HTML escaping of `<b>` and `&`, with the URL linked and its trailing "." left outside the link.
    - A CRLF in the subject collapsed to one line.
- Not done, as the brief says: no dev server, no `next build`, no database access, no email sent, no commit or migration. The dialog and the phone layout have not been seen in a browser.

## Known gaps / risks

- **Migration order.** `followup_sent_at` comes from `202612080001_sales_tools.sql`. If code deploys before the migration, the Leads list still loads, but follow-up buttons show "Not available yet". If the action were somehow called anyway, the claim would fail with a database error and nothing would be sent.
- **Stamp set before the send.** If the SMTP call hangs past the function's time limit, the function is killed before the stamp can be rolled back. The lead would then show "Followed up" with no email sent. Gmail SMTP normally answers within seconds. Teo can use "Send again" if a lead says they got nothing.
- **Not tied to a booking in the same transaction.** Pruning runs just before the send. A booking created in the few seconds between the prune and the SMTP call would still get the email.
- **Consent and deliverability.** The email is a 1:1, owner-sent service message about the person's own unfinished booking. It has an opt-out line and no tracking. It is not marketing, but the legal basis (analytics consent) is thin. The page note tells Teo one follow-up is the limit. "Send again" exists only because the brief asks for an explicit confirm, and it warns that one is the normal limit.
- **Home-page leads get the generic draft.** The booking form appears on the home page and the cluster/service pages. The tracker stores only the pathname. So a visitor who picked PPF in the form on `/` (`?service=ppf`) is stored as `/` and gets the generic draft with the polishing price. Teo can edit the draft before sending. A fix would need the tracker (not mine) to record the chosen service.
- **No suppression list.** If someone replies "no thanks", nothing records it. Teo should press "Remove from list" for that lead; dismissed leads can't be sent to.
- **Booking link domain.** The link uses `SITE_URL`: `NEXT_PUBLIC_SITE_URL`, else Vercel's production host, else `https://stralkastarpolering.se`. The sample used `https://www.stralkastarpolering.se`. Make sure production resolves to the real public domain, not a `*.vercel.app` host.
- **Sender name.** The From name is the brand ("Strålkastarpolering"), not "Teo", because `sendSiteMail` has no `fromName` option. The body is signed by Teo and replies go to Teo.

## Requests for the lead

1. Delete `components/admin/DroppedVisitorTable.tsx`. It is unused now (only `/admin/mail-list` imported it), and I don't own it.
2. `components/admin/SubmitButton.tsx`: `SubmitButton` spreads `{...props}` after `disabled={pending || props.disabled}`. Any caller that passes `disabled` loses the pending lock, so the button stays clickable while the request runs. The Leads dismiss button and possibly others are affected. Fix: destructure `disabled` out of props, or put the spread first. My dialog works around it with `useActionState`'s `pending`.
3. Run the 2026-12-08 migration before, or together with, the deploy. Without it the follow-up buttons stay off.
4. Optional: let `sendSiteMail` take `fromName` (`lib/bookingNotify.ts`), so the follow-up can come from "Teo, Strålkastarpolering". One line in `actions.ts` would then pass it.
5. Optional, in `PLAN.md` / the privacy policy (owned by B): add a line saying leads may get one personal email about their unfinished booking. That makes the analytics-consent basis more transparent.
