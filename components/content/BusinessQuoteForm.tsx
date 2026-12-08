"use client";

import { countFunnelStep } from "@/lib/analytics/funnelClient";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CircleCheckIcon } from "lucide-react";
import { CONTACT_PHONE, CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import {
  BUSINESS_FIELDS,
  BUSINESS_FIELD_ERRORS,
  BUSINESS_LIMITS,
  validateBusiness,
  type BusinessField,
} from "@/lib/callbacks/business";
import { normalizeSwedishPhone } from "@/lib/callbacks/shared";

/**
 * "Begär offert" on /foretag. Posts to /api/callback/business, which puts the
 * request in the admin Callbacks inbox (source 'business') and notifies Teo.
 * Swedish copy, no figures, no promise of when anyone gets in touch.
 */

type Values = Record<BusinessField, string>;

const EMPTY: Values = { company: "", name: "", phone: "", email: "", fleet: "", message: "" };

function track(event: string) {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer?.push({ event });
}

function check(values: Values): Partial<Record<BusinessField, string>> {
  const result = validateBusiness(values);
  const errors: Partial<Record<BusinessField, string>> = result.ok ? {} : { ...result.errors };
  if (!normalizeSwedishPhone(values.phone)) errors.phone = BUSINESS_FIELD_ERRORS.phone;
  return errors;
}

export function BusinessQuoteForm() {
  const id = useId();
  const [values, setValues] = useState<Values>(EMPTY);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<BusinessField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const doneRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  const set = (field: BusinessField) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = event.target.value;
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const found = check(values);
    setErrors(found);
    const first = BUSINESS_FIELDS.find((field) => found[field]);
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/callback/business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, page: window.location.pathname, website }),
      });
      if (response.ok) {
        track("business_quote_request");
        countFunnelStep("quote_sent");
        setDone(true);
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        error?: { code?: string; message?: string };
      } | null;
      const code = data?.error?.code;
      const text = data?.error?.message ?? `Något gick fel. Försök igen eller ring ${CONTACT_PHONE_DISPLAY}.`;
      if (code && (BUSINESS_FIELDS as readonly string[]).includes(code)) {
        setErrors({ [code as BusinessField]: text });
        document.getElementById(`${id}-${code}`)?.focus();
      } else {
        setFormError(text);
      }
    } catch {
      setFormError(
        `Förfrågan kom inte fram. Kontrollera anslutningen och försök igen, eller ring ${CONTACT_PHONE_DISPLAY}.`
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-3xl border border-success/30 bg-success/10 p-6 sm:p-8" data-no-track>
        <p
          ref={doneRef}
          tabIndex={-1}
          role="status"
          className="headline-display flex items-center gap-3 text-2xl font-bold text-text-primary focus:outline-none"
        >
          <CircleCheckIcon className="size-7 shrink-0 text-success" aria-hidden="true" />
          Tack, vi har fått er förfrågan
        </p>
        <p className="mt-4 text-text-secondary">
          Teo hör av sig med en offert för hela flottan, till{" "}
          <strong className="text-text-primary">{values.email.trim()}</strong> eller på telefon.
        </p>
        <p className="mt-3 text-sm text-text-muted">
          Vill ni hellre ringa?{" "}
          <a className="text-beam hover:underline" href={`tel:${CONTACT_PHONE}`}>
            {CONTACT_PHONE_DISPLAY}
          </a>
        </p>
      </div>
    );
  }

  const fieldError = (field: BusinessField) =>
    errors[field] ? (
      <p id={`${id}-${field}-err`} className="mt-1 text-sm font-medium text-pulse-hot">
        {errors[field]}
      </p>
    ) : null;

  const describedBy = (field: BusinessField) => (errors[field] ? `${id}-${field}-err` : undefined);

  const input = (
    field: BusinessField,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement>,
    wide = false
  ) => (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label className="block text-xs text-text-muted" htmlFor={`${id}-${field}`}>
        {label}
        <input
          id={`${id}-${field}`}
          className="booking-field mt-1"
          value={values[field]}
          aria-invalid={errors[field] ? true : undefined}
          aria-describedby={describedBy(field)}
          onChange={set(field)}
          {...props}
        />
      </label>
      {fieldError(field)}
    </div>
  );

  return (
    // data-no-track: the heatmap's typed-text capture skips this form.
    <form className="glass-panel rounded-3xl p-6 sm:p-8" noValidate onSubmit={submit} data-no-track>
      <div className="grid gap-3 sm:grid-cols-2">
        {input(
          "company",
          "Företag",
          { type: "text", autoComplete: "organization", maxLength: BUSINESS_LIMITS.company },
          true
        )}
        {input("name", "Kontaktperson", { type: "text", autoComplete: "name", maxLength: BUSINESS_LIMITS.name })}
        {input("phone", "Telefon", {
          type: "tel",
          inputMode: "tel",
          autoComplete: "tel",
          maxLength: 40,
          placeholder: "070-123 45 67",
        })}
        {input("email", "E-post", { type: "email", autoComplete: "email", maxLength: BUSINESS_LIMITS.email })}
        {input("fleet", "Antal bilar", {
          type: "text",
          inputMode: "numeric",
          autoComplete: "off",
          maxLength: 6,
          placeholder: "T.ex. 8",
        })}
        <div className="sm:col-span-2">
          <label className="block text-xs text-text-muted" htmlFor={`${id}-message`}>
            Meddelande <span className="text-text-muted">(valfritt)</span>
            <textarea
              id={`${id}-message`}
              className="booking-field mt-1 min-h-28 resize-y"
              maxLength={BUSINESS_LIMITS.message}
              placeholder="T.ex. var bilarna står, vilka bilmodeller det gäller eller om ni vill ha PPF-folie."
              value={values.message}
              aria-invalid={errors.message ? true : undefined}
              aria-describedby={`${id}-message-count${errors.message ? ` ${id}-message-err` : ""}`}
              onChange={set("message")}
            />
            <span id={`${id}-message-count`} className="mt-1 block text-right text-xs text-text-muted">
              {values.message.length}/{BUSINESS_LIMITS.message}
            </span>
          </label>
          {fieldError("message")}
        </div>
      </div>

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

      {formError ? (
        <p role="alert" className="mt-6 rounded-xl border border-pulse/40 bg-pulse/10 px-4 py-3 text-sm text-pulse-hot">
          {formError}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary">Ni förbinder er inte till något.</p>
        <button
          type="submit"
          aria-disabled={busy || undefined}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-beam bg-beam px-7 py-3 font-display text-sm font-semibold text-void shadow-[0_0_30px_rgba(255,243,38,0.18)] transition-colors hover:border-white hover:bg-void hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beam"
        >
          {busy ? "Skickar…" : "Skicka förfrågan"}
        </button>
      </div>
      <p className="mt-4 text-xs text-text-muted">
        Vi använder uppgifterna för att ta fram en offert och kontakta er om den. Förfrågan raderas efter tolv
        månader.{" "}
        <Link href="/integritetspolicy" className="text-beam underline-offset-4 hover:underline">
          Integritetspolicy
        </Link>
      </p>
    </form>
  );
}
