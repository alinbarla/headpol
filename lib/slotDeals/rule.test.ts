import assert from "node:assert/strict";
import { describe, it } from "node:test";
// Node runs the .ts file directly and needs the extension; tsc does not allow it.
import {
  DEFAULT_SLOT_DEAL_SETTINGS,
  calendarDaysBetween,
  parseSlotDealSettings,
  slotDealAmountOre,
  stockholmDateKeyOf,
  // @ts-expect-error TS5097
} from "./rule.ts";

/**
 * Stockholm is UTC+1 in winter (CET) and UTC+2 in summer (CEST). The 2026
 * clock changes are 29 March and 25 October, both at 01:00 UTC. Instants are
 * written as literal UTC so a row can't pass by accident of the test machine's
 * own time zone.
 */

const S = DEFAULT_SLOT_DEAL_SETTINGS; // on, 100 kr, 2..7 days
const DEAL = 10000;

type Row = {
  name: string;
  now: string;
  date: string;
  expected: number;
  hasActiveBooking?: boolean;
};

const rows: Row[] = [
  // Plain winter day: 2026-12-07 11:00 in Stockholm.
  { name: "same day", now: "2026-12-07T10:00:00Z", date: "2026-12-07", expected: 0 },
  { name: "next day (1 day ahead)", now: "2026-12-07T10:00:00Z", date: "2026-12-08", expected: 0 },
  { name: "2 days ahead is the first deal day", now: "2026-12-07T10:00:00Z", date: "2026-12-09", expected: DEAL },
  { name: "7 days ahead is the last deal day", now: "2026-12-07T10:00:00Z", date: "2026-12-14", expected: DEAL },
  { name: "8 days ahead is too far", now: "2026-12-07T10:00:00Z", date: "2026-12-15", expected: 0 },
  { name: "a day in the past", now: "2026-12-07T10:00:00Z", date: "2026-12-05", expected: 0 },
  { name: "a booked day never qualifies", now: "2026-12-07T10:00:00Z", date: "2026-12-10", expected: 0, hasActiveBooking: true },

  // Midnight: 23:59:59 on the 7th is still the 7th, 00:00:00 is the 8th.
  { name: "23:59:59 on the 7th: the 9th is 2 days ahead", now: "2026-12-07T22:59:59Z", date: "2026-12-09", expected: DEAL },
  { name: "23:59:59 on the 7th: the 8th is 1 day ahead", now: "2026-12-07T22:59:59Z", date: "2026-12-08", expected: 0 },
  { name: "23:59:59 on the 7th: the 14th is 7 days ahead", now: "2026-12-07T22:59:59Z", date: "2026-12-14", expected: DEAL },
  { name: "23:59:59 on the 7th: the 15th is 8 days ahead", now: "2026-12-07T22:59:59Z", date: "2026-12-15", expected: 0 },
  { name: "00:00:00 on the 8th: the 9th is only 1 day ahead", now: "2026-12-07T23:00:00Z", date: "2026-12-09", expected: 0 },
  { name: "00:00:00 on the 8th: the 10th is 2 days ahead", now: "2026-12-07T23:00:00Z", date: "2026-12-10", expected: DEAL },
  { name: "00:00:00 on the 8th: the 15th is 7 days ahead", now: "2026-12-07T23:00:00Z", date: "2026-12-15", expected: DEAL },

  // Spring forward (29 March 2026, 02:00 -> 03:00 local).
  // 00:30 CET on the 29th is still 23:30 UTC on the 28th.
  { name: "spring: 00:30 on the 29th, the 31st is 2 days ahead", now: "2026-03-28T23:30:00Z", date: "2026-03-31", expected: DEAL },
  { name: "spring: 00:30 on the 29th, the 30th is 1 day ahead", now: "2026-03-28T23:30:00Z", date: "2026-03-30", expected: 0 },
  // 00:30 CEST on the 30th is 22:30 UTC on the 29th (the UTC date is a day behind).
  { name: "spring: 00:30 on the 30th, 1 April is 2 days ahead", now: "2026-03-29T22:30:00Z", date: "2026-04-01", expected: DEAL },
  { name: "spring: 00:30 on the 30th, the 31st is 1 day ahead", now: "2026-03-29T22:30:00Z", date: "2026-03-31", expected: 0 },
  { name: "spring: 00:30 on the 30th, 6 April is 7 days ahead", now: "2026-03-29T22:30:00Z", date: "2026-04-06", expected: DEAL },
  { name: "spring: 00:30 on the 30th, 7 April is 8 days ahead", now: "2026-03-29T22:30:00Z", date: "2026-04-07", expected: 0 },
  // A window that spans the 23-hour day: 7 calendar days, not 168 hours.
  { name: "spring: window over the short day, 1 April from the 25th", now: "2026-03-25T12:00:00Z", date: "2026-04-01", expected: DEAL },
  { name: "spring: window over the short day, 2 April from the 25th", now: "2026-03-25T12:00:00Z", date: "2026-04-02", expected: 0 },
  { name: "spring: the short day itself is 3 days ahead", now: "2026-03-26T12:00:00Z", date: "2026-03-29", expected: DEAL },

  // Fall back (25 October 2026, 03:00 -> 02:00 local).
  // 00:30 CEST on the 25th is 22:30 UTC on the 24th.
  { name: "autumn: 00:30 on the 25th, the 27th is 2 days ahead", now: "2026-10-24T22:30:00Z", date: "2026-10-27", expected: DEAL },
  { name: "autumn: 00:30 on the 25th, the 26th is 1 day ahead", now: "2026-10-24T22:30:00Z", date: "2026-10-26", expected: 0 },
  // 23:30 CET on the 25th (after the change) is 22:30 UTC the same day.
  { name: "autumn: 23:30 on the 25th, the 27th is 2 days ahead", now: "2026-10-25T22:30:00Z", date: "2026-10-27", expected: DEAL },
  { name: "autumn: 23:30 on the 25th, the 26th is 1 day ahead", now: "2026-10-25T22:30:00Z", date: "2026-10-26", expected: 0 },
  // 00:30 CET on the 26th is 23:30 UTC on the 25th (the UTC date is a day behind).
  { name: "autumn: 00:30 on the 26th, the 28th is 2 days ahead", now: "2026-10-25T23:30:00Z", date: "2026-10-28", expected: DEAL },
  { name: "autumn: 00:30 on the 26th, the 27th is 1 day ahead", now: "2026-10-25T23:30:00Z", date: "2026-10-27", expected: 0 },
  { name: "autumn: 00:30 on the 26th, 2 November is 7 days ahead", now: "2026-10-25T23:30:00Z", date: "2026-11-02", expected: DEAL },
  // A window that spans the 25-hour day.
  { name: "autumn: window over the long day, 29 October from the 22nd", now: "2026-10-22T12:00:00Z", date: "2026-10-29", expected: DEAL },
  { name: "autumn: window over the long day, 30 October from the 22nd", now: "2026-10-22T12:00:00Z", date: "2026-10-30", expected: 0 },

  // Year end and leap day.
  { name: "new year: 31 Dec -> 2 Jan is 2 days", now: "2026-12-31T10:00:00Z", date: "2027-01-02", expected: DEAL },
  { name: "new year: 23:30 UTC on the 31st is already 1 Jan", now: "2026-12-31T23:30:00Z", date: "2027-01-02", expected: 0 },
  { name: "leap day: 28 Feb 2028 -> 1 Mar is 2 days", now: "2028-02-28T10:00:00Z", date: "2028-03-01", expected: DEAL },
];

describe("slotDealAmountOre: table", () => {
  for (const row of rows) {
    it(row.name, () => {
      assert.equal(
        slotDealAmountOre({
          date: row.date,
          now: new Date(row.now),
          hasActiveBooking: row.hasActiveBooking ?? false,
          settings: S,
        }),
        row.expected
      );
    });
  }
});

describe("slotDealAmountOre: settings", () => {
  const now = new Date("2026-12-07T10:00:00Z");
  const base = { date: "2026-12-10", now, hasActiveBooking: false };

  it("is off when disabled", () => {
    assert.equal(slotDealAmountOre({ ...base, settings: { ...S, enabled: false } }), 0);
  });
  it("uses the configured amount", () => {
    assert.equal(slotDealAmountOre({ ...base, settings: { ...S, amountOre: 15000 } }), 15000);
  });
  it("uses the configured window", () => {
    const settings = { ...S, minDaysAhead: 1, maxDaysAhead: 3 };
    assert.equal(slotDealAmountOre({ ...base, date: "2026-12-08", settings }), DEAL);
    assert.equal(slotDealAmountOre({ ...base, date: "2026-12-10", settings }), DEAL);
    assert.equal(slotDealAmountOre({ ...base, date: "2026-12-11", settings }), 0);
    assert.equal(slotDealAmountOre({ ...base, date: "2026-12-07", settings }), 0);
  });
  it("min 0 includes today", () => {
    const settings = { ...S, minDaysAhead: 0 };
    assert.equal(slotDealAmountOre({ ...base, date: "2026-12-07", settings }), DEAL);
  });
  it("never goes above the price", () => {
    assert.equal(slotDealAmountOre({ ...base, settings: S, priceOre: 4000 }), 4000);
    assert.equal(slotDealAmountOre({ ...base, settings: S, priceOre: 0 }), 0);
    assert.equal(slotDealAmountOre({ ...base, settings: S, priceOre: 89900 }), DEAL);
  });
  it("refuses a malformed date", () => {
    assert.equal(slotDealAmountOre({ ...base, date: "10 dec", settings: S }), 0);
    assert.equal(slotDealAmountOre({ ...base, date: "", settings: S }), 0);
  });
});

describe("parseSlotDealSettings", () => {
  it("defaults on nothing", () => {
    assert.deepEqual(parseSlotDealSettings(undefined), DEFAULT_SLOT_DEAL_SETTINGS);
    assert.deepEqual(parseSlotDealSettings("x"), DEFAULT_SLOT_DEAL_SETTINGS);
    assert.deepEqual(parseSlotDealSettings({}), DEFAULT_SLOT_DEAL_SETTINGS);
  });
  it("keeps valid values", () => {
    assert.deepEqual(
      parseSlotDealSettings({ enabled: false, amountOre: 20000, minDaysAhead: 3, maxDaysAhead: 10 }),
      { enabled: false, amountOre: 20000, minDaysAhead: 3, maxDaysAhead: 10 }
    );
  });
  it("clamps out-of-range values", () => {
    const parsed = parseSlotDealSettings({ amountOre: 5, minDaysAhead: -4, maxDaysAhead: 9999 });
    assert.equal(parsed.amountOre, 1000);
    assert.equal(parsed.minDaysAhead, 0);
    assert.equal(parsed.maxDaysAhead, 60);
  });
  it("never lets max fall below min", () => {
    const parsed = parseSlotDealSettings({ minDaysAhead: 5, maxDaysAhead: 2 });
    assert.equal(parsed.maxDaysAhead, 5);
  });
  it("ignores wrong types", () => {
    const parsed = parseSlotDealSettings({ enabled: "yes", amountOre: "100", minDaysAhead: NaN });
    assert.deepEqual(parsed, DEFAULT_SLOT_DEAL_SETTINGS);
  });
});

describe("date helpers", () => {
  it("stockholmDateKeyOf follows Stockholm, not UTC", () => {
    assert.equal(stockholmDateKeyOf(new Date("2026-12-07T22:59:59Z")), "2026-12-07");
    assert.equal(stockholmDateKeyOf(new Date("2026-12-07T23:00:00Z")), "2026-12-08");
    assert.equal(stockholmDateKeyOf(new Date("2026-07-01T21:59:59Z")), "2026-07-01");
    assert.equal(stockholmDateKeyOf(new Date("2026-07-01T22:00:00Z")), "2026-07-02");
  });
  it("calendarDaysBetween counts dates, across clock changes", () => {
    assert.equal(calendarDaysBetween("2026-03-28", "2026-03-30"), 2);
    assert.equal(calendarDaysBetween("2026-10-24", "2026-10-26"), 2);
    assert.equal(calendarDaysBetween("2026-12-09", "2026-12-07"), -2);
    assert.ok(Number.isNaN(calendarDaysBetween("nope", "2026-12-07")));
  });
});
