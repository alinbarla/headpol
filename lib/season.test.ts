import { test } from "node:test";
import assert from "node:assert/strict";
// Node runs the .ts file directly and needs the extension; tsc does not allow it.
// @ts-expect-error TS5097
import { isChristmasSeason } from "./season.ts";

test("Christmas season follows Stockholm dates", () => {
  assert.equal(isChristmasSeason(24, new Date("2026-11-30T22:30:00Z")), false); // 30 Nov 23:30
  assert.equal(isChristmasSeason(24, new Date("2026-11-30T23:30:00Z")), true); // 1 Dec 00:30
  assert.equal(isChristmasSeason(24, new Date("2026-12-24T22:30:00Z")), true); // 24 Dec 23:30
  assert.equal(isChristmasSeason(24, new Date("2026-12-24T23:30:00Z")), false); // 25 Dec 00:30
  assert.equal(isChristmasSeason(22, new Date("2026-12-23T10:00:00Z")), false);
  assert.equal(isChristmasSeason(22, new Date("2026-12-22T10:00:00Z")), true);
});
