import assert from "node:assert/strict";
import { describe, it } from "node:test";
// Node runs the .ts file directly and needs the extension; tsc does not allow it.
// @ts-expect-error TS5097
import { planReminder, stockholmWallToInstant, REMINDER_MAX_LOOKAHEAD_MS } from "./schedule.ts";

/**
 * All expected values are literal UTC instants. Stockholm is UTC+1 in winter
 * (CET) and UTC+2 in summer (CEST). Clock changes: 2026-03-29, 2026-10-25,
 * 2027-03-28, 2027-10-31 (01:00 UTC each).
 */

type Row = {
  name: string;
  start: [string, string]; // Stockholm date, time
  created: string; // UTC
  now?: string; // UTC, defaults to far before everything
  status?: string;
  sendAt: string | null;
  kind?: string | null;
  reason?: string | null;
};

const LONG_AGO = "2026-01-01T00:00:00Z";

function run(row: Omit<Row, "name" | "sendAt">) {
  return planReminder({
    startDate: row.start[0],
    startTime: row.start[1],
    createdAt: row.created,
    status: row.status ?? "confirmed",
    now: row.now ?? LONG_AGO,
  });
}

function check(rows: Row[]) {
  for (const row of rows) {
    it(row.name, () => {
      const plan = run(row);
      assert.equal(plan.sendAt ? plan.sendAt.toISOString() : null, row.sendAt);
      if (row.kind !== undefined) assert.equal(plan.kind, row.kind);
      if (row.reason !== undefined) assert.equal(plan.reason, row.reason);
    });
  }
}

describe("lead time over 5 h goes to the 5 h mark", () => {
  check([
    {
      name: "booked two days ahead, start 14:00 winter",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-08T10:00:00Z",
      sendAt: "2026-12-10T08:00:00.000Z",
      kind: "5h",
    },
    {
      name: "booked the same morning, 6 h before the start",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T07:00:00Z",
      sendAt: "2026-12-10T08:00:00.000Z",
      kind: "5h",
    },
    {
      name: "timestamptz string with offset and microseconds",
      start: ["2026-12-10", "14:00:00"],
      created: "2026-12-08T10:00:00.123456+00:00",
      sendAt: "2026-12-10T08:00:00.000Z",
      kind: "5h",
    },
  ]);
});

describe("lead time under 5 h goes to the 1 h mark", () => {
  check([
    {
      name: "3 h of lead",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T10:00:00Z",
      sendAt: "2026-12-10T12:00:00.000Z",
      kind: "1h",
    },
    {
      name: "4 h 59 min of lead",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T08:01:00Z",
      sendAt: "2026-12-10T12:00:00.000Z",
      kind: "1h",
    },
  ]);
});

describe("exactly 5 h of lead is not more than 5 h", () => {
  check([
    {
      name: "5 h 00 min goes to the 1 h mark",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T08:00:00Z",
      sendAt: "2026-12-10T12:00:00.000Z",
      kind: "1h",
    },
    {
      name: "5 h 01 min is over 5 h but the 5 h mark is under 1 h after booking, so 1 h mark",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T07:59:00Z",
      sendAt: "2026-12-10T12:00:00.000Z",
      kind: "1h",
    },
    {
      name: "6 h 00 min: the 5 h mark is exactly 1 h after booking, allowed",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T07:00:00Z",
      sendAt: "2026-12-10T08:00:00.000Z",
      kind: "5h",
    },
    {
      name: "5 h 59 min: 5 h mark is 59 min after booking, falls back to 1 h",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T07:01:00Z",
      sendAt: "2026-12-10T12:00:00.000Z",
      kind: "1h",
    },
  ]);
});

describe("fallback 5 h, then 1 h, then none", () => {
  check([
    {
      name: "2 h 00 min of lead: 1 h mark is exactly 1 h after booking, allowed",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T11:00:00Z",
      sendAt: "2026-12-10T12:00:00.000Z",
      kind: "1h",
    },
    {
      name: "1 h 59 min of lead: no reminder",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T11:01:00Z",
      sendAt: null,
      reason: "no_room_after_booking",
    },
    {
      name: "booked 30 min before: no reminder",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T12:30:00Z",
      sendAt: null,
      reason: "no_room_after_booking",
    },
    {
      name: "created_at after the start (clock skew or backfill): no reminder",
      start: ["2026-12-10", "14:00"],
      created: "2026-12-10T14:00:00Z",
      sendAt: null,
      reason: "no_room_after_booking",
    },
  ]);
});

describe("quiet hours 21:00-07:00 move to 20:00 the evening before", () => {
  check([
    {
      name: "start 08:00: 5 h mark 03:00, moves to 20:00 the day before",
      start: ["2026-12-10", "08:00"],
      created: "2026-12-05T10:00:00Z",
      sendAt: "2026-12-09T19:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "start 11:59: 5 h mark 06:59 is still quiet",
      start: ["2026-12-10", "11:59"],
      created: "2026-12-05T10:00:00Z",
      sendAt: "2026-12-09T19:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "start 12:00: 5 h mark 07:00 is allowed",
      start: ["2026-12-10", "12:00"],
      created: "2026-12-05T10:00:00Z",
      sendAt: "2026-12-10T06:00:00.000Z",
      kind: "5h",
    },
    {
      name: "start 01:59: 5 h mark 20:59 is allowed",
      start: ["2026-12-10", "01:59"],
      created: "2026-12-05T10:00:00Z",
      sendAt: "2026-12-09T19:59:00.000Z",
      kind: "5h",
    },
    {
      name: "start 02:00: 5 h mark 21:00 is quiet, 20:00 the same evening",
      start: ["2026-12-10", "02:00"],
      created: "2026-12-05T10:00:00Z",
      sendAt: "2026-12-09T19:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "booked 19:30 for 08:00 next day: 20:00 would be under 1 h after booking, so 1 h mark",
      start: ["2026-12-10", "08:00"],
      created: "2026-12-09T18:30:00Z",
      sendAt: "2026-12-10T06:00:00.000Z",
      kind: "1h",
    },
    {
      name: "booked 19:00 for 08:00 next day: 20:00 is exactly 1 h after booking, allowed",
      start: ["2026-12-10", "08:00"],
      created: "2026-12-09T18:00:00Z",
      sendAt: "2026-12-09T19:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "booked 22:00 for 08:00 next day: evening is already past, 1 h mark",
      start: ["2026-12-10", "08:00"],
      created: "2026-12-09T21:00:00Z",
      sendAt: "2026-12-10T06:00:00.000Z",
      kind: "1h",
    },
    {
      name: "the 1 h branch ignores quiet hours (as the rule is written)",
      start: ["2026-12-10", "07:30"],
      created: "2026-12-10T03:00:00Z",
      sendAt: "2026-12-10T05:30:00.000Z",
      kind: "1h",
    },
  ]);
});

describe("a start just after midnight", () => {
  check([
    {
      name: "start 00:30: 5 h mark is 19:30 the day before, not quiet",
      start: ["2026-12-10", "00:30"],
      created: "2026-12-05T10:00:00Z",
      sendAt: "2026-12-09T18:30:00.000Z",
      kind: "5h",
    },
    {
      name: "start 03:00: 5 h mark 22:00 the day before is quiet, 20:00 that evening",
      start: ["2026-12-10", "03:00"],
      created: "2026-12-05T10:00:00Z",
      sendAt: "2026-12-09T19:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "start 00:10 booked at 22:30 the day before (lead 1 h 40): no reminder",
      start: ["2026-12-10", "00:10"],
      created: "2026-12-09T21:30:00Z",
      sendAt: null,
    },
    {
      name: "start 00:30 booked at 21:00 the day before (lead 3.5 h): 1 h mark 23:30 across the date",
      start: ["2026-12-10", "00:30"],
      created: "2026-12-09T20:00:00Z",
      sendAt: "2026-12-09T22:30:00.000Z",
      kind: "1h",
    },
  ]);
});

describe("Europe/Stockholm clock changes", () => {
  it("the four change moments are where this file assumes", () => {
    const offset = (iso: string) => {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Stockholm",
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).formatToParts(new Date(iso));
      const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
      const wall = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"));
      return (wall - new Date(iso).getTime()) / 3_600_000;
    };
    assert.equal(offset("2026-03-29T00:59:00Z"), 1);
    assert.equal(offset("2026-03-29T01:00:00Z"), 2);
    assert.equal(offset("2026-10-25T00:59:00Z"), 2);
    assert.equal(offset("2026-10-25T01:00:00Z"), 1);
    assert.equal(offset("2027-03-28T00:59:00Z"), 1);
    assert.equal(offset("2027-03-28T01:00:00Z"), 2);
    assert.equal(offset("2027-10-31T00:59:00Z"), 2);
    assert.equal(offset("2027-10-31T01:00:00Z"), 1);
  });

  it("wall time converts to the right instant around the changes", () => {
    const iso = (d: string, t: string) => stockholmWallToInstant(d, t)?.toISOString();
    assert.equal(iso("2026-03-29", "01:59"), "2026-03-29T00:59:00.000Z");
    assert.equal(iso("2026-03-29", "03:00"), "2026-03-29T01:00:00.000Z");
    assert.equal(iso("2026-03-29", "03:30"), "2026-03-29T01:30:00.000Z");
    assert.equal(iso("2026-10-25", "01:59"), "2026-10-24T23:59:00.000Z");
    assert.equal(iso("2026-10-25", "03:00"), "2026-10-25T02:00:00.000Z");
    assert.equal(iso("2026-10-25", "02:30"), "2026-10-25T00:30:00.000Z"); // first of two
    assert.equal(iso("2026-03-29", "02:30"), "2026-03-29T01:30:00.000Z"); // skipped hour
    assert.equal(iso("2026-12-10", "14:00"), "2026-12-10T13:00:00.000Z");
    assert.equal(iso("2026-07-10", "14:00"), "2026-07-10T12:00:00.000Z");
  });

  it("rejects malformed input", () => {
    assert.equal(stockholmWallToInstant("2026-13-01", "10:00"), null);
    assert.equal(stockholmWallToInstant("2026-12-01", "25:00"), null);
    assert.equal(stockholmWallToInstant("tomorrow", "10:00"), null);
    assert.equal(stockholmWallToInstant("2026-12-01", "ten"), null);
  });

  check([
    {
      name: "spring 2026: start 14:00 CEST, 5 h is elapsed time, 07:00 UTC",
      start: ["2026-03-29", "14:00"],
      created: "2026-03-25T10:00:00Z",
      sendAt: "2026-03-29T07:00:00.000Z",
      kind: "5h",
    },
    {
      name: "spring 2026: start 10:00 CEST, 5 h mark 04:00 is quiet, 20:00 CET the day before",
      start: ["2026-03-29", "10:00"],
      created: "2026-03-25T10:00:00Z",
      sendAt: "2026-03-28T19:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "spring 2026: start 07:00 CEST the day after, 20:00 is CEST (UTC+2)",
      start: ["2026-03-30", "07:00"],
      created: "2026-03-25T10:00:00Z",
      sendAt: "2026-03-29T18:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "spring 2026: booked in the night of the change, start the same afternoon",
      start: ["2026-03-29", "14:00"],
      created: "2026-03-28T23:30:00Z",
      sendAt: "2026-03-29T07:00:00.000Z",
      kind: "5h",
    },
    {
      name: "autumn 2026: start 12:00 CET, 5 h mark 07:00 CET",
      start: ["2026-10-25", "12:00"],
      created: "2026-10-20T10:00:00Z",
      sendAt: "2026-10-25T06:00:00.000Z",
      kind: "5h",
    },
    {
      name: "autumn 2026: start 08:00 CET, 5 h mark quiet, 20:00 CEST the day before",
      start: ["2026-10-25", "08:00"],
      created: "2026-10-20T10:00:00Z",
      sendAt: "2026-10-24T18:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "autumn 2026: start 07:00 CET the day after, 20:00 is CET (UTC+1)",
      start: ["2026-10-26", "07:00"],
      created: "2026-10-20T10:00:00Z",
      sendAt: "2026-10-25T19:00:00.000Z",
      kind: "evening_before",
    },
    {
      name: "spring 2027: start 14:00 CEST",
      start: ["2027-03-28", "14:00"],
      created: "2027-03-20T10:00:00Z",
      sendAt: "2027-03-28T07:00:00.000Z",
      kind: "5h",
    },
    {
      name: "autumn 2027: start 09:00 CET, 20:00 CEST the day before",
      start: ["2027-10-31", "09:00"],
      created: "2027-10-20T10:00:00Z",
      sendAt: "2027-10-30T18:00:00.000Z",
      kind: "evening_before",
    },
  ]);

  it("the longest gap between send and start fits the cron lookahead", () => {
    const plan = run({
      start: ["2026-10-25", "11:59"],
      created: "2026-10-20T10:00:00Z",
    });
    assert.ok(plan.sendAt);
    const start = stockholmWallToInstant("2026-10-25", "11:59");
    assert.ok(start);
    const gap = start.getTime() - plan.sendAt.getTime();
    assert.equal(gap, 16 * 3_600_000 + 59 * 60_000);
    assert.ok(gap < REMINDER_MAX_LOOKAHEAD_MS);
  });
});

describe("a start less than 15 min away", () => {
  const base = {
    start: ["2026-12-10", "14:00"] as [string, string],
    created: "2026-12-08T10:00:00Z",
  };
  check([
    { ...base, name: "14 min away: none", now: "2026-12-10T12:46:00Z", sendAt: null, reason: "start_too_close" },
    { ...base, name: "1 min away: none", now: "2026-12-10T12:59:00Z", sendAt: null, reason: "start_too_close" },
    { ...base, name: "already started: none", now: "2026-12-10T13:30:00Z", sendAt: null, reason: "start_too_close" },
    {
      ...base,
      name: "exactly 15 min away still sends (late tick)",
      now: "2026-12-10T12:45:00Z",
      sendAt: "2026-12-10T08:00:00.000Z",
      kind: "5h",
    },
  ]);
});

describe("due now", () => {
  const base = {
    start: ["2026-12-10", "14:00"] as [string, string],
    created: "2026-12-08T10:00:00Z",
  };
  const dueAt = (now: string) => run({ ...base, now }).due;

  it("not due one second before the send time", () => {
    assert.equal(dueAt("2026-12-10T07:59:59Z"), false);
  });
  it("due exactly at the send time", () => {
    assert.equal(dueAt("2026-12-10T08:00:00Z"), true);
  });
  it("still due when the cron tick is late", () => {
    assert.equal(dueAt("2026-12-10T11:30:00Z"), true);
  });
  it("accepts Date objects", () => {
    const plan = planReminder({
      startDate: "2026-12-10",
      startTime: "14:00",
      createdAt: new Date("2026-12-08T10:00:00Z"),
      status: "pending",
      now: new Date("2026-12-10T09:00:00Z"),
    });
    assert.equal(plan.due, true);
    assert.equal(plan.kind, "5h");
  });
});

describe("status and bad input", () => {
  const base = {
    start: ["2026-12-10", "14:00"] as [string, string],
    created: "2026-12-08T10:00:00Z",
    now: "2026-12-10T09:00:00Z",
  };
  for (const status of ["cancelled", "no_show", "completed", "expired", "", "nonsense"]) {
    it(`status "${status}" never gets a reminder`, () => {
      const plan = run({ ...base, status });
      assert.equal(plan.sendAt, null);
      assert.equal(plan.due, false);
      assert.equal(plan.reason, "status");
    });
  }
  for (const status of ["pending", "confirmed"]) {
    it(`status "${status}" does`, () => {
      const plan = run({ ...base, status });
      assert.equal(plan.due, true);
      assert.equal(plan.reason, null);
    });
  }
  it("bad dates give invalid_input", () => {
    assert.equal(run({ ...base, start: ["x", "14:00"] }).reason, "invalid_input");
    assert.equal(run({ ...base, created: "not a date" }).reason, "invalid_input");
    assert.equal(run({ ...base, now: "not a date" }).reason, "invalid_input");
  });
});

describe("a reschedule counts lead time from rescheduled_at", () => {
  const plan = (rescheduledAt: string | null, created: string, now = LONG_AGO) =>
    planReminder({
      startDate: "2026-12-10",
      startTime: "08:00",
      createdAt: created,
      rescheduledAt,
      status: "confirmed",
      now,
    });

  it("moved at 22:30 to 08:00 next day: no night reminder, 1 h mark 07:00", () => {
    const p = plan("2026-12-09T21:30:00Z", "2026-12-01T10:00:00Z");
    assert.equal(p.sendAt?.toISOString(), "2026-12-10T06:00:00.000Z");
    assert.equal(p.kind, "1h");
  });
  it("without rescheduled_at the old base is created_at", () => {
    const p = plan(null, "2026-12-01T10:00:00Z");
    assert.equal(p.sendAt?.toISOString(), "2026-12-09T19:00:00.000Z");
    assert.equal(p.kind, "evening_before");
  });
  it("an older rescheduled_at than created_at is ignored", () => {
    const p = plan("2026-11-01T10:00:00Z", "2026-12-01T10:00:00Z");
    assert.equal(p.kind, "evening_before");
  });
  it("moved long before the evening mark keeps the 5 h / evening rule", () => {
    const p = plan("2026-12-05T10:00:00Z", "2026-12-01T10:00:00Z");
    assert.equal(p.sendAt?.toISOString(), "2026-12-09T19:00:00.000Z");
  });
  it("a bad rescheduled_at falls back to created_at", () => {
    const p = plan("garbage", "2026-12-01T10:00:00Z");
    assert.equal(p.kind, "evening_before");
  });
  it("moved 1 h 30 before the new start: no reminder", () => {
    const p = plan("2026-12-10T05:30:00Z", "2026-12-01T10:00:00Z");
    assert.equal(p.sendAt, null);
    assert.equal(p.reason, "no_room_after_booking");
  });
});

describe("overdue sends wait out quiet hours", () => {
  const base = {
    startDate: "2026-12-10",
    startTime: "12:00",
    createdAt: "2026-12-05T10:00:00Z",
    status: "confirmed",
  };
  it("5 h mark missed for a 23:30 start, cron back at 22:30: 07:00 is after the start, none", () => {
    const p = planReminder({ ...base, startTime: "23:30", now: "2026-12-10T21:30:00Z" });
    // mark 18:30 local, overdue; now 22:30 local is quiet; 07:00 next day is after the start
    assert.equal(p.sendAt, null);
    assert.equal(p.reason, "start_too_close");
  });
  it("evening mark 20:00 missed, back at 23:00: waits for 07:00, not due now", () => {
    const p = planReminder({
      ...base,
      startTime: "09:00",
      now: "2026-12-09T22:00:00Z", // 23:00 local
    });
    assert.equal(p.due, false);
    assert.equal(p.sendAt?.toISOString(), "2026-12-10T06:00:00.000Z");
  });
  it("same case at 07:00 local is due", () => {
    const p = planReminder({
      ...base,
      startTime: "09:00",
      now: "2026-12-10T06:00:00Z",
    });
    assert.equal(p.due, true);
  });
  it("overdue at 03:00 local waits for 07:00 the same day", () => {
    const p = planReminder({ ...base, startTime: "09:00", now: "2026-12-10T02:00:00Z" });
    assert.equal(p.due, false);
    assert.equal(p.sendAt?.toISOString(), "2026-12-10T06:00:00.000Z");
  });
  it("07:00 would leave under 15 min: no reminder", () => {
    const p = planReminder({ ...base, startTime: "07:10", now: "2026-12-10T02:00:00Z" });
    assert.equal(p.sendAt, null);
    assert.equal(p.reason, "start_too_close");
  });
  it("a 1 h mark that is only a tick late at night still goes out", () => {
    const p = planReminder({
      startDate: "2026-12-10",
      startTime: "07:30",
      createdAt: "2026-12-10T03:00:00Z",
      status: "confirmed",
      now: "2026-12-10T05:35:00Z", // 06:35 local, 5 min late
    });
    assert.equal(p.due, true);
  });
  it("overdue in daytime is simply due", () => {
    const p = planReminder({ ...base, startTime: "16:00", now: "2026-12-10T12:00:00Z" });
    assert.equal(p.due, true);
  });
});
