/**
 * Slot deal: a small discount on a day nobody has booked yet.
 *
 * Pure module: no imports, no database, no clock of its own. Both the booking
 * route (the only place a deal is ever granted) and the availability response
 * (which marks deal slots for the picker) call `slotDealAmountOre`, so the
 * strip a visitor sees and the price the server stores can never disagree.
 *
 * Rule: a day with no active booking, at least `minDaysAhead` and at most
 * `maxDaysAhead` Stockholm calendar days from today. Same-day and next-day
 * bookings keep full price. Days are counted on Stockholm calendar dates, not
 * on elapsed milliseconds, so the 23 h / 25 h days of the clock changes and
 * the hour around midnight don't move a slot in or out of the window.
 */

export type SlotDealSettings = {
  enabled: boolean;
  /** Discount per booking, öre. */
  amountOre: number;
  minDaysAhead: number;
  maxDaysAhead: number;
};

export const DEFAULT_SLOT_DEAL_SETTINGS: SlotDealSettings = {
  enabled: true,
  amountOre: 10000,
  minDaysAhead: 2,
  maxDaysAhead: 7,
};

export const SLOT_DEAL_LIMITS = {
  amountOre: { min: 1000, max: 100000 },
  daysAhead: { min: 0, max: 60 },
} as const;

/** Reads the stored `slot_deal_settings` value; anything odd falls back to defaults. */
export function parseSlotDealSettings(value: unknown): SlotDealSettings {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const d = DEFAULT_SLOT_DEAL_SETTINGS;
  const int = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.round(Math.min(max, Math.max(min, v)))
      : fallback;

  const minDaysAhead = int(
    raw.minDaysAhead,
    d.minDaysAhead,
    SLOT_DEAL_LIMITS.daysAhead.min,
    SLOT_DEAL_LIMITS.daysAhead.max
  );
  const maxDaysAhead = int(
    raw.maxDaysAhead,
    d.maxDaysAhead,
    SLOT_DEAL_LIMITS.daysAhead.min,
    SLOT_DEAL_LIMITS.daysAhead.max
  );

  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : d.enabled,
    amountOre: int(
      raw.amountOre,
      d.amountOre,
      SLOT_DEAL_LIMITS.amountOre.min,
      SLOT_DEAL_LIMITS.amountOre.max
    ),
    minDaysAhead,
    // A window that closes before it opens would silently switch the deal off.
    maxDaysAhead: Math.max(minDaysAhead, maxDaysAhead),
  };
}

const stockholmDateFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The Stockholm calendar date (YYYY-MM-DD) of an instant. */
export function stockholmDateKeyOf(instant: Date): string {
  return stockholmDateFormatter.format(instant);
}

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Whole calendar days from `fromKey` to `toKey` (negative when `toKey` is
 * earlier). Both keys are read as plain dates at UTC midday, so a clock change
 * never adds or removes a day. NaN for a malformed key.
 */
export function calendarDaysBetween(fromKey: string, toKey: string): number {
  const a = DATE_KEY.exec(fromKey);
  const b = DATE_KEY.exec(toKey);
  if (!a || !b) return Number.NaN;
  const from = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]), 12);
  const to = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]), 12);
  return Math.round((to - from) / 86_400_000);
}

export type SlotDealInput = {
  /** The booking day, YYYY-MM-DD (Stockholm). */
  date: string;
  /** The current instant. */
  now: Date;
  /** Whether any active (pending or confirmed, hold not lapsed) booking already sits on `date`. */
  hasActiveBooking: boolean;
  settings: SlotDealSettings;
  /** When given, the deal never exceeds it (a price can't go below 0). */
  priceOre?: number;
};

/** The deal for a booking on `date`, in öre. 0 when the slot doesn't qualify. */
export function slotDealAmountOre(input: SlotDealInput): number {
  const { settings } = input;
  if (!settings.enabled || settings.amountOre <= 0) return 0;
  if (input.hasActiveBooking) return 0;

  const daysAhead = calendarDaysBetween(
    stockholmDateKeyOf(input.now),
    input.date
  );
  if (!Number.isFinite(daysAhead)) return 0;
  if (daysAhead < settings.minDaysAhead || daysAhead > settings.maxDaysAhead) {
    return 0;
  }

  const amount = Math.floor(settings.amountOre);
  return input.priceOre === undefined
    ? amount
    : Math.max(0, Math.min(amount, Math.floor(input.priceOre)));
}
