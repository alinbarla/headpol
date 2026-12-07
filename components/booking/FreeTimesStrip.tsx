"use client";

import { useMemo } from "react";
import type { AvailabilityMap } from "@/lib/availability";
import { slotKey } from "@/lib/booking";
import { salesCopy } from "@/components/booking/salesCopy";
import { addDaysToDateKey, slotIsPast } from "@/lib/time";

/** Days shown, counting today (so the last deal day of the default window fits). */
const DAYS_SHOWN = 8;
const TIMES_PER_DAY = 2;

export type SlotDealInfo = { amountOre: number; dates: string[] };

export type FreeTime = { date: string; time: string; deal: boolean };

/**
 * The next free times, a couple per day over the coming week, from the same
 * availability the picker already loaded. Pure so it can be reasoned about on
 * its own: open hours, minus taken slots, minus the past.
 */
export function nextFreeTimes(input: {
  availability: AvailabilityMap;
  bookedSlots: Set<string>;
  today: string;
  nowDate: string;
  nowTime: string;
  dealDates: ReadonlySet<string>;
}): FreeTime[] {
  const found: FreeTime[] = [];
  for (let i = 0; i < DAYS_SHOWN; i++) {
    const date = addDaysToDateKey(input.today, i);
    const times = (input.availability[date] ?? []).filter(
      (time) =>
        !input.bookedSlots.has(slotKey(date, time)) &&
        !slotIsPast(date, time, input.nowDate, input.nowTime)
    );
    for (const time of times.slice(0, TIMES_PER_DAY)) {
      found.push({ date, time, deal: input.dealDates.has(date) });
    }
  }
  return found;
}

function dayLabel(dateKey: string, locale: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const label = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "sv-SE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d, 12)));
  // Capitalize the weekday only ("Tis 8 dec."), not the month.
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * "Lediga tider i veckan": a row of day columns with the first free times.
 * Slots that earn the slot deal carry the discount tag. Clicking one hands
 * date and time to the picker, which preselects it. Renders nothing until
 * there is something real to show.
 */
export function FreeTimesStrip({
  locale,
  availability,
  bookedSlots,
  deal,
  today,
  nowDate,
  nowTime,
  selectedDate,
  selectedTime,
  loading,
  onPick,
}: {
  locale: string;
  availability: AvailabilityMap;
  bookedSlots: Set<string>;
  deal: SlotDealInfo | null;
  today: string | null;
  nowDate: string | null;
  nowTime: string | null;
  selectedDate: string | null;
  selectedTime: string | null;
  loading: boolean;
  onPick: (date: string, time: string) => void;
}) {
  const copy = salesCopy(locale);

  const times = useMemo(
    () =>
      today && nowDate && nowTime
        ? nextFreeTimes({
            availability,
            bookedSlots,
            today,
            nowDate,
            nowTime,
            dealDates: new Set(deal?.dates ?? []),
          })
        : [],
    [availability, bookedSlots, deal, today, nowDate, nowTime]
  );

  if (loading || times.length === 0) return null;

  const days = [...new Set(times.map((slot) => slot.date))];
  const hasDeal = Boolean(deal && times.some((slot) => slot.deal));

  return (
    <section
      aria-labelledby="free-times-heading"
      className="mb-8 rounded-3xl border border-white/10 bg-void-elevated p-5 sm:p-6"
      data-testid="free-times-strip"
    >
      <h3
        id="free-times-heading"
        className="text-sm font-semibold uppercase tracking-wider text-beam"
      >
        {copy.freeTitle}
      </h3>
      <p className="mt-1 text-xs text-text-muted">
        {hasDeal && deal ? copy.dealNote(deal.amountOre) : copy.freeHint}
      </p>

      <ul className="mt-4 flex gap-3 overflow-x-auto pb-1">
        {days.map((date) => (
          <li key={date} className="w-28 shrink-0">
            <p className="mb-2 text-xs font-medium text-text-secondary">
              {dayLabel(date, locale)}
            </p>
            <div className="flex flex-col gap-2">
              {times
                .filter((slot) => slot.date === date)
                .map((slot) => {
                  const active =
                    selectedDate === slot.date && selectedTime === slot.time;
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      aria-pressed={active}
                      aria-label={`${dayLabel(date, locale)} ${slot.time}${
                        slot.deal && deal
                          ? `, ${copy.dealLineAria(deal.amountOre)}`
                          : ""
                      }`}
                      onClick={() => onPick(slot.date, slot.time)}
                      className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                        active
                          ? "border-beam bg-beam font-semibold text-void"
                          : "border-white/10 text-text-secondary hover:border-beam hover:text-text-primary"
                      }`}
                    >
                      <span className="tabular-nums">{slot.time}</span>
                      {slot.deal && deal ? (
                        <span
                          className={`text-xs font-semibold ${
                            active ? "text-void" : "text-beam"
                          }`}
                        >
                          {copy.dealTag(deal.amountOre)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
