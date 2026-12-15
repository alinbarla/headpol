"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DayPicker, type Matcher } from "react-day-picker";
import { sv, enGB } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import { PhoneCallLink } from "@/components/analytics/PhoneCallLink";
import { countFunnelStep } from "@/lib/analytics/funnelClient";
import {
  analyticsSessionIdForBookingPost,
  attributionForBookingPost,
} from "@/lib/attribution/storage";
import {
  DEFAULT_BOOKING_RULES,
  type AvailabilityMap,
  type BookingRules,
} from "@/lib/availability";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  digitsFromPostalCode,
  formatBookingDate,
  formatOre,
  formatSwedishPostalCode,
  isCompletePostalCode,
  isStockholmCountyPostalCode,
  parseDateKey,
  slotKey,
  toDateKey,
} from "@/lib/booking";
import { SMOOTHERLY_PRICE_ORE } from "@/lib/routes";
import { BOOKING_SET_SERVICE_EVENT } from "@/lib/bookingNav";
import {
  DEFAULT_PRODUCT_ID,
  PRODUCT_LIST,
  getProduct,
  type ProductId,
} from "@/lib/products";
import { addDaysToDateKey, slotIsPast, stockholmDateKey, stockholmTime } from "@/lib/time";
import { useMounted } from "@/lib/useMounted";
import { normalizeGiftCardCode } from "@/lib/giftcards/code";
import { GiftCodeField } from "@/components/booking/GiftCodeField";
import {
  checkGiftCode,
  clearStoredGiftCode,
  formatGiftCodeInput,
  storeGiftCode,
  takeGiftCodeFromUrl,
} from "@/components/booking/giftCode";
import { PpfAddOn } from "@/components/booking/PpfAddOn";
import { Button } from "@/components/ui/Button";
import { CallbackButton } from "@/components/chat/CallbackButton";
import { Container } from "@/components/ui/Container";
import { trackSiteEvent } from "@/lib/analytics/siteEvent";
import { formatOpeningHours, timeGridFor } from "@/lib/openingHours";
import "react-day-picker/style.css";

type BookingStatus = "idle" | "submitting" | "error" | "success";

/** How long the details step sits untouched before the callback line shows. */
const CALLBACK_OFFER_DELAY_MS = 45_000;

/** The server's answer for one code + attempt (with the discount for every service). */
type GiftResult = {
  key: string;
  ok: boolean;
  discountOre: number;
  discounts: Record<string, number>;
  message: string;
};

type BookingsResponse = {
  slots?: string[];
  availability?: AvailabilityMap;
  rules?: BookingRules;
  error?: string;
};

/** Same dataLayer push the other booking forms use. */
function track(event: string, extra?: Record<string, string | number | boolean>) {
  trackSiteEvent(event, extra);
}

/**
 * On a phone the time grid and the details panel sit below the calendar, so the
 * next step is often under the fold after a tap. Scroll just enough to show it,
 * and only when it is not already on screen. Never focuses an input (that would
 * open the keyboard).
 */
function revealNextStep(el: HTMLElement | null, mode: "whole" | "top") {
  if (!el) return;
  const headerOffset = 80; // fixed site header (~59 px) plus breathing room
  const rect = el.getBoundingClientRect();
  // A fixed overlay at the bottom (the cookie banner on a first visit) hides
  // what sits under it, so the usable screen ends where it starts. Sales loop
  // run 8: at 375 px the whole time grid landed under the banner.
  let viewH = window.innerHeight;
  for (const overlay of document.querySelectorAll<HTMLElement>("[data-bottom-overlay]")) {
    const box = overlay.getBoundingClientRect();
    if (
      box.height > 0 &&
      box.width > window.innerWidth * 0.6 &&
      box.bottom >= window.innerHeight - 40 &&
      box.top > headerOffset + 40
    ) {
      viewH = Math.min(viewH, box.top);
    }
  }
  let delta = 0;
  if (mode === "whole") {
    if (rect.bottom <= viewH - 8 && rect.top >= headerOffset) return;
    // Bring the bottom into view, but never push the top under the header.
    delta = Math.min(rect.bottom - viewH + 16, rect.top - headerOffset);
  } else {
    if (rect.top >= headerOffset && rect.top <= viewH - 160) return;
    delta = rect.top - headerOffset - 8;
  }
  if (delta <= 0) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollBy({ top: delta, behavior: reduce ? "auto" : "smooth" });
}

/** Keeps ?service= in the address bar in step with the chosen service. */
function syncServiceUrl(id: ProductId) {
  const url = new URL(window.location.href);
  url.searchParams.set("service", id);
  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash || "#booking"}`
  );
}

export type BookingPickerVariant = "default" | "smootherly";

export function BookingPicker({
  variant = "default",
  defaultService,
}: {
  variant?: BookingPickerVariant;
  /** The page's own service (/ppf, /polering-ppf) when the URL has no ?service=. */
  defaultService?: ProductId;
}) {
  const t = useTranslations("booking");
  const tContact = useTranslations("contact");
  const locale = useLocale();
  const mounted = useMounted();
  const isSmootherly = variant === "smootherly";

  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const timeGridRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [bookedSlots, setBookedSlots] = useState<Set<string>>(new Set());
  const [availability, setAvailability] = useState<AvailabilityMap>({});
  const [rules, setRules] = useState<BookingRules>(DEFAULT_BOOKING_RULES);
  // The hours note waits for the live rules: the defaults still list Saturday.
  const [rulesLoaded, setRulesLoaded] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [status, setStatus] = useState<BookingStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [postalTouched, setPostalTouched] = useState(false);
  const [message, setMessage] = useState("");
  const [withdrawalConsent, setWithdrawalConsent] = useState(false);
  const [serviceId, setServiceId] = useState<ProductId>(defaultService ?? DEFAULT_PRODUCT_ID);
  /** The combo is selected because the PPF add-on put it there (so it can be undone). */
  const [ppfAdded, setPpfAdded] = useState(false);

  // Gift card code (not on the Smootherly partner form). The code the visitor
  // asked to use is `giftCandidate`; every change of code or a new press of
  // "Använd" makes a new key, and the check effect answers for it. The answer
  // holds the discount for every service, so changing service asks nothing
  // (and doesn't use up the per-visitor check limit).
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftInput, setGiftInput] = useState("");
  const [giftCandidate, setGiftCandidate] = useState<string | null>(null);
  const [giftAttempt, setGiftAttempt] = useState(0);
  const [giftResult, setGiftResult] = useState<GiftResult | null>(null);
  // Quiet "we can call you instead" line for visitors who open the details
  // step and then sit there without typing (sales loop run 8, ROADMAP 32).
  const [callbackOffer, setCallbackOffer] = useState(false);
  const callbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (callbackTimerRef.current) clearTimeout(callbackTimerRef.current);
  }, []);

  const giftKey =
    !isSmootherly && giftCandidate
      ? `${giftCandidate}|${giftAttempt}`
      : null;
  const giftAnswer = giftKey && giftResult?.key === giftKey ? giftResult : null;
  const giftChecking = Boolean(giftKey && !giftAnswer);
  const giftServiceDiscountOre = giftAnswer
    ? giftAnswer.discounts[serviceId] ?? giftAnswer.discountOre
    : 0;
  const giftApplied =
    giftAnswer?.ok && giftServiceDiscountOre > 0 && giftCandidate
      ? { code: giftCandidate, discountOre: giftServiceDiscountOre }
      : null;
  const giftError = giftAnswer && !giftApplied ? giftAnswer.message : null;
  const giftTyped = giftOpen && giftInput.trim().length > 0;
  const giftPending =
    giftTyped &&
    !giftApplied &&
    (normalizeGiftCardCode(giftInput) ?? giftInput.trim()) !== giftCandidate;

  const displayPriceOre = isSmootherly
    ? SMOOTHERLY_PRICE_ORE
    : getProduct(serviceId).priceOre;
  const giftDiscountOre = giftApplied
    ? Math.min(giftApplied.discountOre, displayPriceOre)
    : 0;
  const payPriceOre = displayPriceOre - giftDiscountOre;

  const dateLocale = locale === "sv" ? sv : enGB;

  // Derived rather than stored: today's date differs between the server render
  // and the client, so it can only be read once the component has mounted.
  const today = mounted ? toDateKey(new Date()) : null;

  const horizonKey = useMemo(
    () => (today ? addDaysToDateKey(today, rules.horizonDays) : null),
    [today, rules.horizonDays]
  );

  const loadBookings = useCallback(async () => {
    if (!today || !horizonKey) return false;

    try {
      const response = await fetch(
        `/api/bookings?from=${today}&to=${horizonKey}`
      );
      const data = (await response.json()) as BookingsResponse;

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to load bookings");
      }

      setBookedSlots(new Set(data.slots ?? []));
      if (data.availability) setAvailability(data.availability);
      if (data.rules) {
        setRules(data.rules);
        setRulesLoaded(true);
      }
      return true;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t("loadError"));
      return false;
    }
  }, [today, horizonKey, t]);

  useEffect(() => {
    if (!mounted || isSmootherly) return;

    const applyFromUrl = () => {
      const fromUrl = new URLSearchParams(window.location.search).get("service");
      setServiceId(getProduct(fromUrl ?? defaultService).id);
      setPpfAdded(false);
    };

    applyFromUrl();

    const onSetService = (event: Event) => {
      const detail = (event as CustomEvent<ProductId>).detail;
      setServiceId(getProduct(detail).id);
      setPpfAdded(false);
      setErrorMessage(null);
      setStatus((current) => (current === "success" ? "idle" : current));
    };

    window.addEventListener(BOOKING_SET_SERVICE_EVENT, onSetService);
    window.addEventListener("popstate", applyFromUrl);
    return () => {
      window.removeEventListener(BOOKING_SET_SERVICE_EVENT, onSetService);
      window.removeEventListener("popstate", applyFromUrl);
    };
  }, [mounted, isSmootherly, defaultService]);

  // A code brought from /presentkort (#kod=, ?kod= or this tab's sessionStorage) is
  // filled in and checked straight away.
  useEffect(() => {
    if (!mounted || isSmootherly) return;

    const applyStoredCode = () => {
      const code = takeGiftCodeFromUrl();
      if (!code) return;
      setGiftOpen(true);
      setGiftInput(code);
      setGiftCandidate(code);
    };

    applyStoredCode();
  }, [mounted, isSmootherly]);

  useEffect(() => {
    if (!giftKey || !giftCandidate) return;

    let cancelled = false;
    // The answer carries every service's discount; the service sent only
    // fills the single discountOre field.
    void checkGiftCode(giftCandidate, DEFAULT_PRODUCT_ID).then((result) => {
      if (!cancelled) setGiftResult({ key: giftKey, ...result });
    });
    return () => {
      cancelled = true;
    };
  }, [giftKey, giftCandidate]);

  function applyGiftCode() {
    const code = normalizeGiftCardCode(giftInput);
    setErrorMessage(null);
    if (!code) {
      // Shown by the server's own wording for a malformed code.
      setGiftCandidate(giftInput.trim() || null);
      setGiftAttempt((n) => n + 1);
      return;
    }
    setGiftInput(code);
    setGiftCandidate(code);
    setGiftAttempt((n) => n + 1);
    storeGiftCode(code);
  }

  function removeGiftCode() {
    setGiftInput("");
    setGiftCandidate(null);
    setGiftResult(null);
    setErrorMessage(null);
    clearStoredGiftCode();
  }

  useEffect(() => {
    if (!today || !horizonKey) return;

    let cancelled = false;

    async function init() {
      setSlotsLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch(
          `/api/bookings?from=${today}&to=${horizonKey}`
        );
        const data = (await response.json()) as BookingsResponse;

        if (cancelled) return;

        if (!response.ok) {
          throw new Error(data.error ?? "Failed to load bookings");
        }

        setBookedSlots(new Set(data.slots ?? []));
        setAvailability(data.availability ?? {});
        if (data.rules) {
          setRules(data.rules);
          setRulesLoaded(true);
        }
      } catch (error) {
        if (cancelled) return;
        setErrorMessage(error instanceof Error ? error.message : t("loadError"));
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
    // today/horizonKey are stable for the session; t omitted to avoid re-fetch loops
  }, [today, horizonKey]);

  const selectedKey = selectedDate ? toDateKey(selectedDate) : null;

  /** Open slots for the selected day, driven by the server's availability map. */
  const openTimes = useMemo(
    () => (selectedKey ? (availability[selectedKey] ?? []) : []),
    [availability, selectedKey]
  );

  /**
   * Only the picked day's open hours (booked ones crossed out), so a weekday
   * doesn't open on a wall of closed morning hours; 08–19 before a day is picked.
   */
  const nowDate = mounted ? stockholmDateKey() : null;
  const nowTime = mounted ? stockholmTime() : null;

  // Today's hours that have already passed are left out too (not crossed out).
  const displayTimes = useMemo(
    () =>
      timeGridFor(
        selectedKey && nowDate && nowTime
          ? openTimes.filter((time) => !slotIsPast(selectedKey, time, nowDate, nowTime))
          : openTimes
      ),
    [openTimes, selectedKey, nowDate, nowTime]
  );

  /** Days with no open slots at all, or where every open slot is taken. */
  const closedDates = useMemo(() => {
    if (!today || !horizonKey) return [];

    const closed: Date[] = [];
    let cursor = today;

    for (let i = 0; i <= 400 && cursor <= horizonKey; i++) {
      const times = availability[cursor];
      const allTaken =
        !times ||
        times.length === 0 ||
        times.every((time) => bookedSlots.has(slotKey(cursor, time)));

      if (allTaken) closed.push(parseDateKey(cursor));
      cursor = addDaysToDateKey(cursor, 1);
    }

    return closed;
  }, [availability, bookedSlots, today, horizonKey]);

  const disabledDays: Matcher[] =
    today && horizonKey
      ? [
          { before: parseDateKey(today) },
          { after: parseDateKey(horizonKey) },
          ...closedDates,
        ]
      : [{ dayOfWeek: [0, 1, 2, 3, 4, 5, 6] }];

  const postalInArea = isStockholmCountyPostalCode(postalCode);
  const postalInvalidFormat =
    postalTouched &&
    postalCode.trim().length > 0 &&
    !isCompletePostalCode(postalCode);
  const showOutOfArea = isCompletePostalCode(postalCode) && !postalInArea;

  const nameOk = name.trim().length >= 2;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const phoneOk = phone.replace(/\D/g, "").length >= 8;
  const addressOk = address.trim().length >= 8;

  const detailsReady =
    nameOk && emailOk && phoneOk && addressOk && postalInArea;

  const canSubmit = Boolean(
    selectedKey &&
      selectedTime &&
      detailsReady &&
      (isSmootherly || withdrawalConsent) &&
      openTimes.includes(selectedTime) &&
      !bookedSlots.has(slotKey(selectedKey, selectedTime)) &&
      !(nowDate && nowTime && slotIsPast(selectedKey, selectedTime, nowDate, nowTime)) &&
      status !== "submitting" &&
      !slotsLoading &&
      (isSmootherly || (!giftChecking && !giftPending && !(giftTyped && giftError)))
  );

  // Once a slot is chosen, say why "Boka tid" is still disabled. A silent grey
  // button reads as a broken form, e.g. when browser autofill puts a 4-digit
  // postcode in the field (autofill never fires blur, so the field's own
  // error stays hidden). Steps still to do read as neutral text; only
  // entries that are actually wrong are shown as errors.
  const blockingHints: Array<{ text: string; isError: boolean }> = [];
  if (selectedKey && selectedTime && !canSubmit && status !== "submitting") {
    const todo = (text: string) => blockingHints.push({ text, isError: false });
    const wrong = (text: string) => blockingHints.push({ text, isError: true });
    const emptyFields = [
      !name.trim() || !nameOk ? t("name") : null,
      !email.trim() ? t("email") : null,
      !phone.trim() ? t("phone") : null,
      !address.trim() ? t("address") : null,
      !postalCode.trim() ? t("postalCode") : null,
    ].filter((field): field is string => field !== null);
    if (emptyFields.length > 0) {
      todo(t("fillIn", { fields: emptyFields.join(", ") }));
    }
    if (email.trim() && !emailOk) wrong(t("checkEmail"));
    if (phone.trim() && !phoneOk) wrong(t("checkPhone"));
    if (address.trim() && !addressOk) wrong(t("checkAddress"));
    if (postalCode.trim() && !isCompletePostalCode(postalCode)) {
      wrong(t("invalidPostalCode"));
    } else if (showOutOfArea) {
      wrong(t("outOfArea"));
    }
    if (!isSmootherly && !withdrawalConsent) {
      todo(t("acceptTerms"));
    }
    if (!isSmootherly && (giftPending || (giftTyped && giftError))) {
      todo(t("giftNotApplied"));
    }
  }

  // Cookieless funnel count: the booking section came on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || isSmootherly || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          countFunnelStep("booking_seen");
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isSmootherly]);

  async function handleBooking() {
    if (!selectedKey || !selectedTime || !detailsReady) return;
    if (!isSmootherly) countFunnelStep("submit_clicked");

    setStatus("submitting");
    setErrorMessage(null);

    try {
      const endpoint = isSmootherly
        ? "/api/smootherly/bookings"
        : "/api/bookings";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedKey,
          time: selectedTime,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          postalCode: formatSwedishPostalCode(postalCode),
          locale,
          ...(isSmootherly
            ? { message: message.trim() || undefined }
            : {
                withdrawalConsent,
                serviceId,
                giftCode: giftApplied ? giftApplied.code : undefined,
              }),
          attribution: attributionForBookingPost(),
          analyticsSessionId: analyticsSessionIdForBookingPost(),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        message?: string;
        confirmationUrl?: string;
        ok?: boolean;
      };

      // The code was refused when the booking was sent (for example a
      // Ge bort-kort for someone who has booked before). Nothing was booked.
      if (data.error === "GIFT_CODE") {
        const message = data.message ?? t("bookingError");
        if (giftKey) {
          setGiftResult({ key: giftKey, ok: false, discountOre: 0, discounts: {}, message });
        }
        setStatus("error");
        setErrorMessage(message);
        return;
      }

      if (response.status === 409) {
        setStatus("error");
        setErrorMessage(t("slotTaken"));
        await loadBookings();
        return;
      }

      if (response.status === 422 || data.error === "OUT_OF_SERVICE_AREA") {
        setStatus("error");
        setErrorMessage(t("outOfArea"));
        return;
      }

      if (!response.ok) {
        throw new Error(data.error ?? t("bookingError"));
      }

      if (isSmootherly) {
        setStatus("success");
        setSelectedDate(undefined);
        setSelectedTime(null);
        setName("");
        setEmail("");
        setPhone("");
        setAddress("");
        setPostalCode("");
        setPostalTouched(false);
        setMessage("");
        await loadBookings();
        return;
      }

      if (!data.confirmationUrl) {
        throw new Error(t("bookingError"));
      }

      clearStoredGiftCode();

      window.location.assign(data.confirmationUrl);
    } catch (error) {
      setStatus("error");
      setErrorMessage(
        error instanceof Error ? error.message : t("bookingError")
      );
    }
  }

  return (
    <section id="booking" ref={sectionRef} className="section-anchor py-24 sm:py-32">
      <Container>
        <div className="mb-12 max-w-2xl">
          <h2 className="headline-display text-4xl font-bold text-text-primary sm:text-5xl">
            {t("title")}
          </h2>
          <p className="mt-4 text-lg text-text-secondary">{t("subtitle")}</p>
        </div>

        {!isSmootherly && (
          <fieldset className="mb-8">
            <legend className="text-sm font-semibold uppercase tracking-wider text-beam">
              {t("selectService")}
            </legend>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {PRODUCT_LIST.map((product) => {
                const active = serviceId === product.id;
                const label = locale === "en" ? product.nameEn : product.nameSv;
                return (
                  <label
                    key={product.id}
                    className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                      active
                        ? "border-beam bg-beam/10"
                        : "border-white/10 bg-void-elevated hover:border-beam/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="booking-service"
                      value={product.id}
                      className="sr-only"
                      checked={active}
                      onChange={() => {
                        setServiceId(product.id);
                        setPpfAdded(false);
                        syncServiceUrl(product.id);
                      }}
                    />
                    <span className="block font-display text-base font-semibold text-text-primary">
                      {label}
                    </span>
                    <span className="mt-1 flex items-baseline gap-2 text-sm">
                      <span className="font-semibold text-beam">
                        {product.priceLabel}/{product.unit}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-text-muted">{t("priceAnchor")}</p>
            {(serviceId === "polering" ||
              (serviceId === "polering-ppf" && ppfAdded)) && (
              <PpfAddOn
                locale={locale}
                added={ppfAdded}
                onAdd={() => {
                  setServiceId("polering-ppf");
                  setPpfAdded(true);
                  syncServiceUrl("polering-ppf");
                  track("ppf_add_on", { action: "add" });
                }}
                onUndo={() => {
                  setServiceId("polering");
                  setPpfAdded(false);
                  syncServiceUrl("polering");
                  track("ppf_add_on", { action: "undo" });
                }}
              />
            )}
          </fieldset>
        )}

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="glass-panel rounded-3xl p-6 sm:p-8">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-beam">
              {t("selectDate")}
            </h3>
            <div className="booking-calendar mt-4 min-h-[280px]">
              {mounted && today ? (
                <DayPicker
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    setSelectedTime(null);
                    setErrorMessage(null);
                    if (status === "success") setStatus("idle");
                    // Tapping the chosen date again clears it: nothing to reveal then.
                    if (date) {
                      track("booking_date_selected");
                      if (!isSmootherly) countFunnelStep("date_picked");
                      requestAnimationFrame(() =>
                        revealNextStep(timeGridRef.current, "whole")
                      );
                    }
                  }}
                  disabled={disabledDays}
                  locale={dateLocale}
                  weekStartsOn={1}
                  modifiers={{ fullyBooked: closedDates }}
                  modifiersClassNames={{
                    selected: "rdp-selected-custom",
                    today: "rdp-today-custom",
                    fullyBooked: "rdp-fully-booked",
                  }}
                />
              ) : (
                <div
                  className="flex h-full min-h-[280px] items-center justify-center rounded-xl border border-white/5 text-sm text-text-muted"
                  aria-hidden="true"
                />
              )}
            </div>
            <p className="mt-3 min-h-4 text-xs text-text-muted">
              {rulesLoaded
                ? t("availabilityNote", {
                    hours: formatOpeningHours(rules, locale === "sv" ? "sv" : "en"),
                  })
                : null}
            </p>

            <h3 className="mt-8 text-sm font-semibold uppercase tracking-wider text-beam">
              {t("selectTime")}
            </h3>
            <div
              ref={timeGridRef}
              className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {displayTimes.map((slot) => {
                const isOpen = openTimes.includes(slot);
                const isBooked = Boolean(
                  selectedKey && bookedSlots.has(slotKey(selectedKey, slot))
                );
                const isPast = Boolean(
                  selectedKey &&
                    nowDate &&
                    nowTime &&
                    slotIsPast(selectedKey, slot, nowDate, nowTime)
                );
                const isUnavailable =
                  Boolean(selectedKey) && (isPast || !isOpen || isBooked);
                const disabled =
                  !selectedKey || isUnavailable || slotsLoading;
                const active = selectedTime === slot && !isUnavailable;

                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedTime(slot);
                      setErrorMessage(null);
                      if (status === "success") setStatus("idle");
                      track("booking_time_selected");
                      if (!isSmootherly) countFunnelStep("time_picked");
                      requestAnimationFrame(() =>
                        revealNextStep(detailsRef.current, "top")
                      );
                    }}
                    aria-label={isBooked ? t("slotBooked", { time: slot }) : slot}
                    className={`min-h-11 rounded-xl border px-2 py-2 text-sm font-medium transition-colors ${
                      isUnavailable
                        ? "cursor-not-allowed border-white/5 bg-void-surface/40 text-text-muted line-through opacity-45"
                        : active
                          ? "cursor-pointer border-beam bg-beam font-semibold text-void"
                          : disabled
                            ? "cursor-not-allowed border-white/5 text-text-muted"
                            : "cursor-pointer border-white/10 text-text-secondary hover:border-beam hover:text-text-primary"
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
            {slotsLoading && (
              <p className="mt-3 text-xs text-text-muted">{t("loadingSlots")}</p>
            )}
          </div>

          <div
            ref={detailsRef}
            className="flex flex-col gap-6"
            onFocusCapture={(event) => {
              // Only the contact fields (they all carry autocomplete), not the
              // gift code or the terms checkbox.
              const field = event.target as HTMLElement;
              if (!isSmootherly && field.tagName === "INPUT" && field.hasAttribute("autocomplete")) {
                countFunnelStep("details_started");
                if (!callbackTimerRef.current) {
                  callbackTimerRef.current = setTimeout(
                    () => setCallbackOffer(true),
                    CALLBACK_OFFER_DELAY_MS
                  );
                }
              }
            }}
          >
            <div className="glass-panel rounded-3xl p-6 sm:p-8">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-beam">
                {t("yourDetails")}
              </h3>
              {callbackOffer && status === "idle" && !name.trim() && !email.trim() && !phone.trim() && !address.trim() ? (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-white/10 px-4 py-3">
                  <p className="text-sm text-text-secondary">{t("callbackOffer")}</p>
                  <CallbackButton variant="outline" className="px-4! py-2!" eventName="callback_open_booking" />
                </div>
              ) : null}
              <div className="mt-4 space-y-3">
                <label className="block text-xs text-text-muted">
                  {t("name")}
                  <input
                    className="booking-field mt-1"
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                    }}
                  />
                </label>
                <label className="block text-xs text-text-muted">
                  {t("email")}
                  <input
                    className="booking-field mt-1"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    maxLength={120}
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                    }}
                  />
                </label>
                <label className="block text-xs text-text-muted">
                  {t("phone")}
                  <input
                    className="booking-field mt-1"
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    required
                    maxLength={40}
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                    }}
                  />
                </label>
                <label className="block text-xs text-text-muted">
                  {t("address")}
                  <textarea
                    className="booking-field mt-1 min-h-20 resize-y"
                    name="address"
                    autoComplete="street-address"
                    required
                    maxLength={200}
                    value={address}
                    onChange={(event) => {
                      setAddress(event.target.value);
                    }}
                  />
                </label>
                <label className="block text-xs text-text-muted">
                  {t("postalCode")}
                  <input
                    className="booking-field mt-1"
                    type="text"
                    name="postal-code"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    required
                    maxLength={6}
                    placeholder={t("postalCodePlaceholder")}
                    value={postalCode}
                    aria-invalid={showOutOfArea || postalInvalidFormat}
                    aria-describedby={
                      showOutOfArea
                        ? "booking-postal-out-of-area"
                        : postalInvalidFormat
                          ? "booking-postal-invalid"
                          : undefined
                    }
                    onChange={(event) => {
                      const next = event.target.value.replace(/[^\d\s]/g, "");
                      setPostalCode(next);
                    }}
                    onBlur={() => {
                      setPostalTouched(true);
                      const digits = digitsFromPostalCode(postalCode);
                      if (digits.length === 5) {
                        setPostalCode(formatSwedishPostalCode(digits));
                      }
                    }}
                  />
                </label>
                {showOutOfArea && (
                  <p
                    id="booking-postal-out-of-area"
                    role="alert"
                    className="text-sm font-medium text-pulse-hot"
                  >
                    {t("outOfArea")}
                  </p>
                )}
                {postalInvalidFormat && (
                  <p
                    id="booking-postal-invalid"
                    role="alert"
                    className="text-sm font-medium text-pulse-hot"
                  >
                    {t("invalidPostalCode")}
                  </p>
                )}
                {isSmootherly && (
                  <label className="block text-xs text-text-muted">
                    {t("messageOptional")}
                    <textarea
                      className="booking-field mt-1 min-h-24 resize-y"
                      name="message"
                      maxLength={1000}
                      placeholder={t("messagePlaceholder")}
                      value={message}
                      onChange={(event) => {
                        setMessage(event.target.value);
                        if (status === "success") setStatus("idle");
                      }}
                    />
                  </label>
                )}
              </div>

              <fieldset className="mt-6">
                <legend className="text-xs uppercase tracking-wider text-text-muted">
                  {isSmootherly
                    ? t("smootherlyPaymentTitle")
                    : t("paymentTitle")}
                </legend>
                {isSmootherly ? (
                  <div className="mt-3 rounded-2xl border border-beam/40 bg-beam/5 px-4 py-3">
                    <p className="text-sm font-semibold text-text-primary">
                      {t("smootherlyPriceNote", {
                        price: formatOre(displayPriceOre),
                      })}
                    </p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {t("smootherlyPayHint")}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 rounded-2xl border border-beam/40 bg-beam/5 px-4 py-3">
                      <p className="text-sm font-semibold text-text-primary">
                        {t("payNow", { price: formatOre(payPriceOre) })}
                      </p>
                      {giftApplied ? (
                        <p className="mt-0.5 text-xs text-text-secondary">
                          <s className="text-text-muted">
                            {t("giftFullPrice")} {formatOre(displayPriceOre)}
                          </s>{" "}
                          ·{" "}
                          {t("giftApplied", {
                            code: giftApplied.code,
                            amount: formatOre(giftDiscountOre),
                          })}
                        </p>
                      ) : null}
                      <p className="mt-0.5 text-xs text-text-muted">
                        {t("payNowHint")}
                      </p>
                    </div>

                    <GiftCodeField
                      open={giftOpen}
                      onOpen={() => setGiftOpen(true)}
                      value={giftInput}
                      onChange={(next) => {
                        setGiftInput(formatGiftCodeInput(next));
                        setErrorMessage(null);
                      }}
                      onApply={applyGiftCode}
                      onRemove={removeGiftCode}
                      checking={giftChecking}
                      applied={giftApplied !== null && !giftPending}
                      error={giftPending ? null : giftError}
                      labels={{
                        toggle: t("giftToggle"),
                        label: t("giftLabel"),
                        placeholder: t("giftPlaceholder"),
                        apply: t("giftApply"),
                        checking: t("giftChecking"),
                        remove: t("giftRemove"),
                        appliedHint: t("giftAppliedHint"),
                        appliedLine: giftApplied
                          ? t("giftApplied", {
                              code: giftApplied.code,
                              amount: formatOre(giftDiscountOre),
                            })
                          : "",
                      }}
                    />

                    <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-text-secondary">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-[var(--beam)]"
                        checked={withdrawalConsent}
                        onChange={(event) => {
                          setWithdrawalConsent(event.target.checked);
                          setErrorMessage(null);
                        }}
                      />
                      <span>{t("withdrawalConsent")}</span>
                    </label>
                  </>
                )}
              </fieldset>

              <p className="mt-6 text-xs uppercase tracking-wider text-text-muted">
                {t("selected")}
              </p>
              <p className="mt-2 text-lg font-medium text-text-primary">
                {selectedDate && selectedTime
                  ? `${formatBookingDate(selectedDate, locale)} · ${selectedTime}`
                  : !selectedDate
                    ? t("noDate")
                    : t("noTime")}
              </p>

              {status === "success" && (
                <p
                  role="status"
                  className="mt-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
                >
                  {isSmootherly ? t("smootherlySuccess") : t("bookingSuccess")}
                </p>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-pulse/40 bg-pulse/10 px-4 py-3 text-sm text-pulse-hot"
                >
                  {errorMessage}
                </p>
              )}

              <Button
                className="mt-6 w-full"
                disabled={!canSubmit}
                aria-describedby={
                  blockingHints.length > 0 ? "booking-blocking-hints" : undefined
                }
                onClick={() => void handleBooking()}
              >
                {status === "submitting"
                  ? t("submitting")
                  : isSmootherly
                    ? t("smootherlySubmit")
                    : t("confirmBooking")}
              </Button>
              {blockingHints.length > 0 && (
                <ul
                  id="booking-blocking-hints"
                  role="status"
                  aria-live="polite"
                  className="mt-3 space-y-1 text-sm"
                >
                  {blockingHints.map((hint) => (
                    <li
                      key={hint.text}
                      className={
                        hint.isError
                          ? "font-medium text-pulse-hot"
                          : "text-text-secondary"
                      }
                    >
                      {hint.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="glass-panel rounded-3xl p-6 sm:p-8">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-beam">
                {tContact("title")}
              </h3>
              <div className="mt-6 space-y-4">
                <PhoneCallLink className="block cursor-pointer rounded-2xl border border-white/10 bg-void-surface/60 px-4 py-4 transition-colors hover:border-beam">
                  <span className="text-xs uppercase tracking-wider text-text-muted">
                    {tContact("call")}
                  </span>
                  <span className="mt-1 block text-lg font-semibold text-beam">
                    {CONTACT_PHONE_DISPLAY}
                  </span>
                </PhoneCallLink>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="block cursor-pointer rounded-2xl border border-white/10 bg-void-surface/60 px-4 py-4 transition-colors hover:border-beam"
                >
                  <span className="text-xs uppercase tracking-wider text-text-muted">
                    {tContact("emailAction")}
                  </span>
                  <span className="mt-1 block text-lg font-semibold text-beam">
                    {CONTACT_EMAIL}
                  </span>
                </a>
              </div>
              <p className="mt-4 text-sm text-text-secondary">
                {tContact("area")}
              </p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
