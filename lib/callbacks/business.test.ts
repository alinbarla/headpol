// Run: node --test lib/callbacks/business.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error -- node needs the extension; the app imports this file without one
import { cleanLine, cleanMultiline, parseFleetSize, validateBusiness, BUSINESS_LIMITS } from "./business.ts";
// @ts-expect-error -- node needs the extension; the app imports this file without one
import { formatSwedishPhone, normalizeSwedishPhone } from "./shared.ts";

const good = {
  company: "  Bilhallen   i Solna AB ",
  name: "Anna Svensson",
  email: " Anna@Bilhallen.SE ",
  fleet: "12",
  message: "Hej!\r\n\r\n\r\n\r\nVi har tolv bilar\u0007 i Solna.",
};

test("a complete request is accepted and cleaned", () => {
  const result = validateBusiness(good);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.company, "Bilhallen i Solna AB");
  assert.equal(result.value.email, "anna@bilhallen.se");
  assert.equal(result.value.fleetSize, 12);
  assert.equal(result.value.message, "Hej!\n\nVi har tolv bilar i Solna.");
});

test("the message is optional", () => {
  const result = validateBusiness({ ...good, message: "   " });
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.value.message, null);
});

test("required fields are reported by name", () => {
  const result = validateBusiness({});
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(Object.keys(result.errors).sort(), ["company", "email", "fleet", "name"]);
});

test("a too long message is refused, not cut", () => {
  const result = validateBusiness({ ...good, message: "x".repeat(BUSINESS_LIMITS.message + 1) });
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.errors.message);
  assert.equal(validateBusiness({ ...good, message: "x".repeat(BUSINESS_LIMITS.message) }).ok, true);
});

test("a too long company name is refused", () => {
  const result = validateBusiness({ ...good, company: "A".repeat(BUSINESS_LIMITS.company + 1) });
  assert.equal(result.ok, false);
});

test("bad emails are refused", () => {
  for (const email of [
    "",
    "anna",
    "anna@",
    "anna@bilhallen",
    "an na@bilhallen.se",
    "anna@bilhallen.se?subject=x",
    "anna&bcc=x@bilhallen.se",
    "anna%0a@bilhallen.se",
    "anna@bil/hallen.se",
  ]) {
    assert.equal(validateBusiness({ ...good, email }).ok, false, email);
  }
  for (const email of ["anna.svensson+fleet@bil-hallen.se", "ola@åkeri.se", "o'neil@mail.example.co.uk"]) {
    assert.equal(validateBusiness({ ...good, email }).ok, true, email);
  }
});

test("fleet size: digits with spaces, within 1–10 000", () => {
  assert.equal(parseFleetSize("1 200"), 1200);
  assert.equal(parseFleetSize(" 3 "), 3);
  assert.equal(parseFleetSize(5), 5);
  assert.equal(parseFleetSize("10000"), 10000);
  assert.equal(parseFleetSize("0"), null);
  assert.equal(parseFleetSize("10001"), null);
  assert.equal(parseFleetSize("12 bilar"), null);
  assert.equal(parseFleetSize("1.5"), null);
  assert.equal(parseFleetSize("-3"), null);
  assert.equal(parseFleetSize(null), null);
});

test("cleanLine and cleanMultiline drop control characters", () => {
  assert.equal(cleanLine("a\tb\nc\u0000d", 50), "a b c d");
  assert.equal(cleanLine("   ", 50), null);
  assert.equal(cleanLine(42, 50), null);
  assert.equal(cleanMultiline("a  \n  b\u0000c", 50), "a\nb c");
});

test("phone numbers use the shared Swedish rule", () => {
  assert.equal(formatSwedishPhone(normalizeSwedishPhone("+46 70 123 45 67") ?? ""), "070-123 45 67");
  assert.equal(normalizeSwedishPhone("+44 20 1234 5678"), null);
});
