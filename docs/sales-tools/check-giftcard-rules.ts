/**
 * Assertions for the pure gift card rules (no database, no mail).
 *
 *   npx jiti docs/sales-tools/check-giftcard-rules.ts
 *
 * Covers acceptance checks 4 and 6 at the rule level; the database-level
 * guarantees are in selftest-giftcards.sql.
 */

import assert from "node:assert/strict";
import { CODE_PATTERN, generateGiftCardCode, normalizeGiftCardCode } from "../../lib/giftcards/code";
import { buildGiftCardEmail } from "../../lib/giftcards/email";
import { renderGiftCardPdf } from "../../lib/giftcards/pdf";
import {
  balanceAfterSpend,
  evaluateCard,
  normalizePhone,
  rewardDecision,
  samePerson,
  visitorMessage,
  type CardForCheck,
  type CodeRefusal,
} from "../../lib/giftcards/rules";

let passed = 0;
function check(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve(fn()).then(() => {
    passed++;
    console.log(`ok - ${name}`);
  });
}

const future = new Date(Date.now() + 30 * 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();

const giveaway: CardForCheck = {
  status: "active",
  kind: "giveaway",
  balance_ore: 20_000,
  expires_at: future,
  new_customers_only: true,
  owner_email: "Giver@Example.se",
  owner_phone: "070-123 45 67",
};
const paid: CardForCheck = { ...giveaway, kind: "paid", new_customers_only: false, balance_ore: 50_000 };
const friend = { email: "friend@example.se", phone: "073 999 88 77" };

function evaluate(card: CardForCheck, overrides: Partial<Parameters<typeof evaluateCard>[0]> = {}) {
  return evaluateCard({
    card,
    customer: friend,
    priceOre: 89_900,
    returningCustomer: false,
    reservedElsewhere: false,
    ...overrides,
  });
}

async function main() {
  await check("codes match SP-XXXX-XXXX and avoid look-alikes", () => {
    for (let i = 0; i < 2000; i++) {
      const code = generateGiftCardCode();
      assert.match(code, CODE_PATTERN);
      assert.doesNotMatch(code.slice(3), /[01OI]/);
    }
  });

  await check("typed codes are normalised", () => {
    assert.equal(normalizeGiftCardCode(" sp abcd 2345 "), "SP-ABCD-2345");
    assert.equal(normalizeGiftCardCode("SPABCD2345"), "SP-ABCD-2345");
    assert.equal(normalizeGiftCardCode("abcd-2345"), "SP-ABCD-2345");
    // The sample code has an O, which no real code has: it can never match a card.
    assert.equal(normalizeGiftCardCode("SP-DEMO-2345"), null);
    assert.match("SP-DEMO-2345", CODE_PATTERN);
    assert.equal(normalizeGiftCardCode("SP-TEST-0000"), null, "0 is not in the alphabet");
    assert.equal(normalizeGiftCardCode("SP-ABCD-234"), null);
    assert.equal(normalizeGiftCardCode(42), null);
  });

  await check("phones compare across formats", () => {
    assert.equal(normalizePhone("070-123 45 67"), "701234567");
    assert.equal(normalizePhone("+46 70 123 45 67"), "701234567");
    assert.equal(normalizePhone("0046701234567"), "701234567");
    assert.equal(normalizePhone("12"), null);
    assert.ok(samePerson({ phone: "+46701234567" }, { phone: "070 123 45 67" }));
    assert.ok(samePerson({ email: " GIVER@example.se" }, { email: "giver@example.se" }));
    assert.ok(!samePerson({ email: null, phone: null }, { email: null, phone: null }));
  });

  await check("an active card takes min(balance, price) off", () => {
    assert.deepEqual(evaluate(giveaway), { ok: true, discountOre: 20_000 });
    assert.deepEqual(evaluate(paid, { priceOre: 30_000 }), { ok: true, discountOre: 30_000 });
    assert.deepEqual(evaluate(paid, { priceOre: 0 }), { ok: false, reason: "nothing_to_discount" });
  });

  await check("used, pending, cancelled and expired cards are refused", () => {
    assert.deepEqual(evaluate({ ...paid, status: "used", balance_ore: 0 }), { ok: false, reason: "used" });
    assert.deepEqual(evaluate({ ...paid, balance_ore: 0 }), { ok: false, reason: "used" });
    assert.deepEqual(evaluate({ ...paid, status: "pending" }), { ok: false, reason: "not_active" });
    assert.deepEqual(evaluate({ ...paid, status: "cancelled" }), { ok: false, reason: "not_active" });
    assert.deepEqual(evaluate({ ...paid, expires_at: past }), { ok: false, reason: "expired" });
  });

  await check("a card reserved on another open booking is refused", () => {
    assert.deepEqual(evaluate(paid, { reservedElsewhere: true }), { ok: false, reason: "reserved" });
  });

  await check("giveaway: refuses the giver (email or phone) and returning customers", () => {
    assert.deepEqual(evaluate(giveaway, { customer: { email: "giver@example.se" } }), { ok: false, reason: "own_card" });
    assert.deepEqual(evaluate(giveaway, { customer: { phone: "+46 70 123 45 67" } }), { ok: false, reason: "own_card" });
    assert.deepEqual(evaluate(giveaway, { returningCustomer: true }), { ok: false, reason: "not_first_time" });
    // Paid cards are for anyone, the buyer and returning customers included.
    assert.ok(evaluate(paid, { customer: { email: "giver@example.se" }, returningCustomer: true }).ok);
  });

  await check("visitor messages are uniform (no enumeration)", () => {
    const leaky: CodeRefusal[] = ["not_found", "not_active", "expired", "used", "not_first_time", "own_card", "reserved", "nothing_to_discount", "already_applied"];
    const messages = new Set(leaky.map(visitorMessage));
    assert.equal(messages.size, 1);
  });

  await check("balance never goes below 0", () => {
    assert.equal(balanceAfterSpend(20_000, 89_900), 0);
    assert.equal(balanceAfterSpend(50_000, 20_000), 30_000);
    assert.equal(balanceAfterSpend(0, 100), 0);
    assert.equal(balanceAfterSpend(100, -50), 100);
  });

  await check("giver reward: only for another person, never for reward cards, capped", () => {
    const base = {
      parentKind: "giveaway" as const,
      giver: { email: "giver@example.se", phone: "0701234567" },
      customer: friend,
      rewardEnabled: true,
      rewardsLast365Days: 0,
      maxPerYear: 5,
    };
    assert.deepEqual(rewardDecision(base), { ok: true });
    assert.deepEqual(rewardDecision({ ...base, parentKind: "paid" }), { ok: true });
    assert.deepEqual(rewardDecision({ ...base, parentKind: "reward" }), { ok: false, reason: "reward_card" });
    assert.deepEqual(rewardDecision({ ...base, rewardEnabled: false }), { ok: false, reason: "disabled" });
    assert.deepEqual(rewardDecision({ ...base, customer: { phone: "+46 70 123 45 67" } }), { ok: false, reason: "self_use" });
    assert.deepEqual(rewardDecision({ ...base, rewardsLast365Days: 5 }), { ok: false, reason: "cap" });
    assert.deepEqual(rewardDecision({ ...base, rewardsLast365Days: 4 }), { ok: true });
    assert.deepEqual(rewardDecision({ ...base, giver: {} }), { ok: false, reason: "no_contact" });
  });

  await check("PDF survives hostile customer text (emoji, other scripts, very long)", async () => {
    const bytes = await renderGiftCardPdf(
      {
        code: "SP-DEMO-2345",
        kind: "paid",
        value_ore: 2_000_000,
        expires_at: future,
        recipient_name: "Łukasz 李 🎁 Åsa-Märta Öberg-Ängström von Långnamnsson",
        message: "🚗".repeat(50) + " " + "ÅÄÖ ".repeat(200),
      },
      { siteUrl: "https://www.stralkastarpolering.se" }
    );
    assert.ok(bytes.length > 1000);
    assert.equal(new TextDecoder("latin1").decode(bytes.slice(0, 5)), "%PDF-");
  });

  await check("email escapes customer text and has a plain-text part", () => {
    const mail = buildGiftCardEmail(
      {
        code: "SP-DEMO-2345",
        kind: "paid",
        value_ore: 50_000,
        expires_at: future,
        owner_name: "<script>alert(1)</script>",
        recipient_name: "\"><img src=x onerror=alert(1)>",
        message: "<b>hej</b>",
      },
      { siteUrl: "https://www.stralkastarpolering.se", rewardValueOre: 20_000 }
    );
    assert.ok(!mail.html.includes("<script>"));
    assert.ok(!mail.html.includes("<img src=x"));
    assert.ok(!mail.html.includes("<b>hej</b>"));
    assert.ok(mail.text.includes("SP-DEMO-2345"));
    assert.equal(mail.filename, "presentkort-SP-DEMO-2345.pdf");
  });

  console.log(`\n${passed} checks passed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
