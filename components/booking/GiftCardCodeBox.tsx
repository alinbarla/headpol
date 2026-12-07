"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleCheckIcon } from "lucide-react";
import { formatOre } from "@/lib/booking";
import { normalizeGiftCardCode } from "@/lib/giftcards/code";
import { bookingUrl, PRODUCTS } from "@/lib/products";
import {
  checkGiftCode,
  formatGiftCodeInput,
  storeGiftCode,
  takeGiftCodeFromUrl,
} from "@/components/booking/giftCode";

/** The most booked service: the box shows what the code takes off it. */
const SHOWN = PRODUCTS.polering;

type Answer = { code: string; ok: boolean; discountOre: number; message: string };

/**
 * "Har du fått ett presentkort?" on /presentkort. The QR code on every card
 * lands here with #kod= (older links: ?kod=), which is filled in and checked at once; the code is
 * then kept in this tab's sessionStorage so the booking form picks it up.
 */
export function GiftCardCodeBox() {
  const id = useId();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [website, setWebsite] = useState("");
  const started = useRef(false);

  async function check(raw: string) {
    const code = normalizeGiftCardCode(raw) ?? raw.trim();
    if (!code || busy) return;
    setBusy(true);
    const result = await checkGiftCode(code, SHOWN.id, website);
    setBusy(false);
    setAnswer({ code, ...result });
    if (result.ok) storeGiftCode(code);
  }

  // Run once on mount: a code from the QR link is filled in and checked.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const fromLink = takeGiftCodeFromUrl();
    if (!fromLink) return;
    const run = async () => {
      setValue(fromLink);
      setBusy(true);
      const result = await checkGiftCode(fromLink, SHOWN.id);
      setBusy(false);
      setAnswer({ code: fromLink, ...result });
    };
    void run();
  }, []);

  const current = normalizeGiftCardCode(value) ?? value.trim();
  const shown = answer && answer.code === current ? answer : null;
  const ok = shown?.ok === true;
  const payOre = ok ? Math.max(0, SHOWN.priceOre - shown.discountOre) : SHOWN.priceOre;

  return (
    <div data-no-track>
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void check(value);
        }}
      >
        <label className="block flex-1 text-sm text-text-secondary" htmlFor={`${id}-code`}>
          Presentkortskod
          <input
            id={`${id}-code`}
            className="booking-field mt-1 font-mono text-lg uppercase tracking-[0.14em] md:text-base"
            type="text"
            name="gift-code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={14}
            placeholder="SP-XXXX-XXXX"
            value={value}
            aria-invalid={shown && !shown.ok ? true : undefined}
            aria-describedby={shown ? `${id}-answer` : undefined}
            onChange={(event) => setValue(formatGiftCodeInput(event.target.value))}
          />
        </label>
        {/* Honeypot: hidden from people and screen readers, bots fill it in. */}
        <div className="absolute left-[-9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor={`${id}-website`}>Lämna tomt</label>
          <input
            id={`${id}-website`}
            type="text"
            name="sp-extra"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={!value.trim() || busy}
          className="min-h-11 cursor-pointer rounded-full border border-beam px-6 font-display text-sm font-semibold text-beam transition-colors hover:bg-beam hover:text-void disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent disabled:hover:text-beam"
        >
          {busy ? "Kontrollerar…" : "Kontrollera koden"}
        </button>
      </form>

      <div aria-live="polite">
        {shown ? (
          ok ? (
            <div id={`${id}-answer`} className="mt-5 rounded-2xl border border-success/30 bg-success/10 p-4 sm:p-5">
              <p className="flex items-center gap-2 font-semibold text-success">
                <CircleCheckIcon className="size-5 shrink-0" aria-hidden="true" />
                Koden fungerar.
              </p>
              <p className="mt-2 text-sm text-text-secondary">
                Värdet dras av när du bokar. På {SHOWN.nameSv.toLowerCase()} betalar du{" "}
                <strong className="text-text-primary">{formatOre(payOre)}</strong> i stället för{" "}
                <s>{formatOre(SHOWN.priceOre)}</s>, och du betalar först när jobbet är klart.
              </p>
              <p className="mt-1 text-xs text-text-muted">
                Ett Ge bort-kort gäller bara om du inte har anlitat oss tidigare.
              </p>
              <a
                href={bookingUrl(SHOWN.id)}
                onClick={() => storeGiftCode(shown.code)}
                className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-beam bg-beam px-7 py-3 font-display text-sm font-semibold text-void transition-colors hover:bg-void hover:text-white hover:border-white"
              >
                Boka med koden
              </a>
            </div>
          ) : (
            <p id={`${id}-answer`} role="alert" className="mt-4 text-sm font-medium text-pulse-hot">
              {shown.message}
            </p>
          )
        ) : null}
      </div>
    </div>
  );
}
