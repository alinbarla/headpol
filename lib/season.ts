/**
 * Seasonal switches for time-limited copy. Pages that use them must revalidate
 * (ISR) so the copy turns itself off without a deploy: the date is read each
 * time the page is regenerated.
 */

/** Month and day in Stockholm time. */
function stockholmMonthDay(now: Date): { month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Stockholm",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  return {
    month: Number(parts.find((p) => p.type === "month")?.value),
    day: Number(parts.find((p) => p.type === "day")?.value),
  };
}

/** True from 1 December to `lastDay` December (Stockholm time). */
export function isChristmasSeason(lastDay = 24, now: Date = new Date()): boolean {
  const { month, day } = stockholmMonthDay(now);
  return month === 12 && day <= lastDay;
}
