"use client";

import { countFunnelStep } from "@/lib/analytics/funnelClient";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { TEAM_NAME } from "@/lib/chat/core";
import { CONTACT_PHONE, CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import {
  CALLBACK_WHEN,
  WHEN_LABEL_SV,
  normalizeSwedishPhone,
  type CallbackWhen,
} from "@/lib/callbacks/shared";

/**
 * "Ring mig upp": one step, phone required, the rest optional. Used inside the
 * chat panel (⋮ menu) and in the small dialog opened from page CTAs. Needs a
 * `.spc` ancestor for the chat's colours (chat.css).
 */

const PHONE_ERROR = "Skriv ett svenskt telefonnummer, t.ex. 070-123 45 67.";

function track(event: string) {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer?.push({ event });
}

export function CallbackForm({
  source,
  onDone,
  doneLabel,
  autoFocus = true,
}: {
  source: "site" | "chat";
  /** Button under the thank-you text (back to the chat, or close the dialog). */
  onDone?: () => void;
  doneLabel?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [when, setWhen] = useState<CallbackWhen>("asap");
  const [topic, setTopic] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const doneRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (autoFocus) phoneRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!normalizeSwedishPhone(phone)) {
      setPhoneError(PHONE_ERROR);
      phoneRef.current?.focus();
      return;
    }
    setPhoneError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          name,
          when,
          topic,
          website,
          source,
          page: window.location.pathname,
        }),
      });
      if (res.ok) {
        track("callback_request");
        countFunnelStep("callback_sent");
        setDone(true);
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
      if (data?.error?.code === "phone") {
        setPhoneError(data.error.message ?? PHONE_ERROR);
        phoneRef.current?.focus();
      } else {
        setError(data?.error?.message ?? `Något gick fel. Försök igen eller ring ${CONTACT_PHONE_DISPLAY}.`);
      }
    } catch {
      setError("Ingen anslutning. Försök igen.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="spc-cb is-done" data-no-track>
        <p ref={doneRef} className="spc-cb-ok" tabIndex={-1} role="status">
          Tack! {TEAM_NAME} ringer dig.
        </p>
        <p className="spc-cb-sub">
          Vill du hellre ringa själv? <a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_DISPLAY}</a>
        </p>
        {onDone ? (
          <button type="button" className="spc-restart" onClick={onDone}>
            {doneLabel ?? "Stäng"}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    // data-no-track: the heatmap's typed-text capture skips this form (the number is only for the call).
    <form className="spc-cb" noValidate onSubmit={submit} data-no-track>
      <p className="spc-cb-sub">Lämna ditt nummer, så ringer {TEAM_NAME} upp dig.</p>

      <label className="spc-field" htmlFor={`${id}-phone`}>
        <span>Telefonnummer</span>
      </label>
      <input
        ref={phoneRef}
        id={`${id}-phone`}
        className="spc-input"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        maxLength={40}
        placeholder="070-123 45 67"
        value={phone}
        aria-invalid={phoneError ? true : undefined}
        aria-describedby={phoneError ? `${id}-phone-err` : undefined}
        onChange={(event) => {
          setPhone(event.target.value);
          if (phoneError) setPhoneError(null);
        }}
      />
      {phoneError ? (
        <p id={`${id}-phone-err`} className="spc-field-err">
          {phoneError}
        </p>
      ) : null}

      <label className="spc-field" htmlFor={`${id}-name`}>
        <span>
          Namn <small>(valfritt)</small>
        </span>
      </label>
      <input
        id={`${id}-name`}
        className="spc-input"
        type="text"
        autoComplete="name"
        maxLength={120}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />

      <fieldset className="spc-when">
        <legend className="spc-field">
          <span>När passar det?</span>
        </legend>
        <div className="spc-when-opts">
          {CALLBACK_WHEN.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name={`${id}-when`}
                value={value}
                checked={when === value}
                onChange={() => setWhen(value)}
              />
              <span>{WHEN_LABEL_SV[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="spc-field" htmlFor={`${id}-topic`}>
        <span>
          Vad gäller det? <small>(valfritt)</small>
        </span>
      </label>
      <input
        id={`${id}-topic`}
        className="spc-input"
        type="text"
        maxLength={300}
        placeholder="T.ex. gula strålkastare på en Volvo"
        value={topic}
        onChange={(event) => setTopic(event.target.value)}
      />

      {/* Honeypot: hidden from people and screen readers, bots fill it in. */}
      <div className="spc-hp" aria-hidden="true">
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

      {error ? (
        <p className="spc-sys is-err" role="alert">
          {error}
        </p>
      ) : null}

      <button className="spc-cta" type="submit" aria-disabled={busy || undefined}>
        {busy ? "Skickar…" : "Ring mig upp"}
      </button>
      <p className="spc-cb-priv">
        Vi använder numret bara för att ringa upp dig. <Link href="/integritetspolicy">Integritet</Link>
      </p>
    </form>
  );
}
