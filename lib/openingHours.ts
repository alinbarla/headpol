/**
 * Opening-hours text and the picker's time grid, derived from the live booking
 * rules (admin → Regler) so the site never promises a day the calendar won't
 * take. Self-contained (no "@/" imports) so `node --test` can load it.
 */

/** The parts of BookingRules this file reads (0 = Sunday, 6 = Saturday). */
export type HoursRules = {
  weekdays: number[];
  startHour: number;
  /** Exclusive: endHour 21 means the last slot starts at 20:00. */
  endHour: number;
  saturdayStartHour: number;
  saturdayEndHour: number;
  sundayStartHour: number;
  sundayEndHour: number;
};

type Locale = "sv" | "en";

const SHORT: Record<Locale, string[]> = {
  sv: ["sön", "mån", "tis", "ons", "tor", "fre", "lör"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

function hh(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function windowFor(rules: HoursRules, day: number): [number, number] {
  if (day === 0) return [rules.sundayStartHour, rules.sundayEndHour];
  if (day === 6) return [rules.saturdayStartHour, rules.saturdayEndHour];
  return [rules.startHour, rules.endHour];
}

type Group = { days: number[]; start: number; end: number };

/**
 * Open days grouped into runs (Monday first) that share the same hours, e.g.
 * [Mon–Fri 16–21], [Sun 08–20]. A run is consecutive days only.
 */
export function openingHourGroups(rules: HoursRules): Group[] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const open = new Set(rules.weekdays);
  const groups: Group[] = [];
  let previous: number | null = null;

  for (const day of order) {
    if (!open.has(day)) {
      previous = null;
      continue;
    }
    const [start, end] = windowFor(rules, day);
    const last = groups[groups.length - 1];
    if (last && previous !== null && last.start === start && last.end === end) {
      last.days.push(day);
    } else {
      groups.push({ days: [day], start, end });
    }
    previous = day;
  }
  return groups;
}

function dayLabel(days: number[], locale: Locale): string {
  const names = SHORT[locale];
  if (days.length === 1) return names[days[0]];
  if (days.length === 2) return `${names[days[0]]}, ${names[days[1]]}`;
  return `${names[days[0]]}–${names[days[days.length - 1]]}`;
}

/** "mån–fre 16:00–21:00 · sön 08:00–20:00" (Monday first). */
export function formatOpeningHours(rules: HoursRules, locale: Locale): string {
  return openingHourGroups(rules)
    .map((g) => `${dayLabel(g.days, locale)} ${hh(g.start)}–${hh(g.end)}`)
    .join(" · ");
}

/** The picker's fixed 08:00–19:00 grid. */
export const BASE_TIME_GRID: readonly string[] = Array.from({ length: 12 }, (_, i) =>
  hh(8 + i)
);

/**
 * The times shown for the picked day: only the hours that day is open (booked
 * ones stay in the list, crossed out by the picker). Before a day is picked,
 * or on a day with nothing open, the fixed 08–19 grid is shown greyed out.
 * Sales loop run 8: the full 08–19 grid on a weekday showed eight crossed-out
 * hours first, so on a phone the day looked fully booked (0 mobile time picks
 * from the first date picks).
 */
export function timeGridFor(openTimes: readonly string[]): string[] {
  if (openTimes.length === 0) return [...BASE_TIME_GRID];
  return [...new Set(openTimes)].sort();
}
