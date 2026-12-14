import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error TS5097
import { formatOpeningHours, timeGridFor } from "./openingHours.ts";

const live = {
  weekdays: [1, 2, 3, 4, 5, 0],
  startHour: 16,
  endHour: 21,
  saturdayStartHour: 8,
  saturdayEndHour: 20,
  sundayStartHour: 8,
  sundayEndHour: 20,
};

test("hours text leaves out a closed Saturday", () => {
  assert.equal(formatOpeningHours(live, "sv"), "mån–fre 16:00–21:00 · sön 08:00–20:00");
  assert.equal(formatOpeningHours(live, "en"), "Mon–Fri 16:00–21:00 · Sun 08:00–20:00");
});

test("hours text joins Saturday and Sunday when both are open", () => {
  const all = { ...live, weekdays: [0, 1, 2, 3, 4, 5, 6] };
  assert.equal(formatOpeningHours(all, "sv"), "mån–fre 16:00–21:00 · lör, sön 08:00–20:00");
});

test("hours text splits a gap in the week", () => {
  const gap = { ...live, weekdays: [1, 2, 4, 5] };
  assert.equal(formatOpeningHours(gap, "sv"), "mån, tis 16:00–21:00 · tor, fre 16:00–21:00");
});

test("time grid keeps 08–19 and adds the day's later slots", () => {
  const grid = timeGridFor(["16:00", "17:00", "18:00", "19:00", "20:00"]);
  assert.equal(grid[0], "08:00");
  assert.equal(grid[grid.length - 1], "20:00");
  assert.equal(grid.length, 13);
  assert.equal(timeGridFor([]).length, 12);
});
