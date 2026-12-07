/**
 * Writes sample gift card PDFs and emails without a database or mail server.
 *
 *   npx jiti docs/sales-tools/render-samples.ts
 *
 * Output: docs/sales-tools/sample-giftcard*.pdf and docs/sales-tools/samples/*.
 * The code SP-DEMO-2345 is a valid format but never issued.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildGiftCardEmail } from "../../lib/giftcards/email";
import { renderGiftCardPdf } from "../../lib/giftcards/pdf";
import { isGiftCardCode } from "../../lib/giftcards/code";
import type { GiftCardKind } from "../../lib/giftcards/types";

const SITE = "https://www.stralkastarpolering.se";
const CODE = "SP-DEMO-2345";
const OUT = join(process.cwd(), "docs", "sales-tools");
const SAMPLES = join(OUT, "samples");

if (!isGiftCardCode(CODE)) throw new Error("Demo code is not a valid code");

const expires = (days: number) => new Date(Date.UTC(2026, 11, 8) + days * 86_400_000).toISOString();

const cards: Array<{
  file: string;
  kind: GiftCardKind;
  card: Parameters<typeof renderGiftCardPdf>[0] & { owner_name: string };
}> = [
  {
    file: "sample-giftcard.pdf",
    kind: "giveaway",
    card: {
      code: CODE,
      kind: "giveaway",
      value_ore: 20_000,
      expires_at: expires(183),
      owner_name: "Åsa Öberg",
    },
  },
  {
    file: "sample-giftcard-paid.pdf",
    kind: "paid",
    card: {
      code: CODE,
      kind: "paid",
      value_ore: 150_000,
      balance_ore: 150_000,
      expires_at: expires(730),
      owner_name: "Björn Ängström",
      recipient_name: "Märta Åkesson",
      // Emoji and "ł" are outside WinAnsi: they must be dropped, not crash.
      message:
        "Grattis på födelsedagen, Märta! Nu blir det klart sikte på vägen hem till Göteborg 🚗✨ Kram från Björn & Łukasz. Åäö ÅÄÖ é ü – \"citat\" … och en lite längre rad så att radbrytningen syns ordentligt.",
    },
  },
  {
    file: "sample-giftcard-reward.pdf",
    kind: "reward",
    card: {
      code: CODE,
      kind: "reward",
      value_ore: 20_000,
      expires_at: expires(365),
      owner_name: "Åsa Öberg",
    },
  },
];

async function main() {
  mkdirSync(SAMPLES, { recursive: true });

  for (const { file, card } of cards) {
    const bytes = await renderGiftCardPdf(card, { siteUrl: SITE });
    writeFileSync(join(OUT, file), bytes);
    console.log(`wrote ${file} (${bytes.length} bytes)`);

    const mail = buildGiftCardEmail(card, {
      siteUrl: SITE,
      rewardValueOre: card.kind === "reward" ? null : 20_000,
      parentKind: card.kind === "reward" ? "giveaway" : null,
    });
    writeFileSync(join(SAMPLES, `email-${card.kind}.html`), mail.html);
    writeFileSync(
      join(SAMPLES, `email-${card.kind}.txt`),
      `Subject: ${mail.subject}\nAttachment: ${mail.filename}\n\n${mail.text}\n`
    );
    console.log(`wrote samples/email-${card.kind}.html + .txt — ${mail.subject}`);
  }

  // A partly used paid card: shows the remaining balance line.
  const used = await renderGiftCardPdf(
    { ...cards[1].card, balance_ore: 60_100, message: null, recipient_name: null },
    { siteUrl: SITE }
  );
  writeFileSync(join(OUT, "sample-giftcard-paid-balance.pdf"), used);
  console.log("wrote sample-giftcard-paid-balance.pdf");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
