"use client";

import { countFunnelStep } from "@/lib/analytics/funnelClient";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CircleCheckIcon } from "lucide-react";
import { CONTACT_PHONE, CONTACT_PHONE_DISPLAY, formatOre } from "@/lib/booking";
import { normalizeSwedishPhone } from "@/lib/callbacks/shared";
import { PRODUCT_LIST } from "@/lib/products";

/**
 * "Beställ presentkort" on /presentkort. Posts to /api/giftcards/request,
 * which stores a pending card for Teo; nothing is paid online. Swedish copy,
 * no promise of when Teo gets in touch.
 */

const MESSAGE_MAX = 300;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = "name" | "email" | "phone" | "amount" | "message";

const FIELD_ERRORS: Record<Field, string> = {
  name: "Skriv ditt namn.",
  email: "Kontrollera e-postadressen.",
  phone: "Skriv ett svenskt telefonnummer, t.ex. 070-123 45 67.",
  amount: "Välj ett belopp mellan 100 och 20 000 kr.",
  message: `Hälsningen får vara högst ${MESSAGE_MAX} tecken.`,
};

/** Presets follow the service prices, so a card covers one whole job. */
const PRESETS = PRODUCT_LIST.map((product) => ({
  id: product.id,
  kr: Math.round(product.priceOre / 100),
  label: product.nameSv,
}));

function track(event: string) {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer?.push({ event });
}

export function GiftCardRequestForm() {
  const id = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [preset, setPreset] = useState<string>(PRESETS[0]?.id ?? "other");
  const [otherKr, setOtherKr] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [doneEmail, setDoneEmail] = useState<string | null>(null);
  const doneRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (doneEmail) doneRef.current?.focus();
  }, [doneEmail]);

  const amountKr =
    preset === "other"
      ? Number(otherKr.replace(/\s/g, ""))
      : (PRESETS.find((item) => item.id === preset)?.kr ?? 0);

  function validate(): Partial<Record<Field, string>> {
    const next: Partial<Record<Field, string>> = {};
    if (name.trim().length < 2) next.name = FIELD_ERRORS.name;
    if (!EMAIL_PATTERN.test(email.trim())) next.email = FIELD_ERRORS.email;
    if (!normalizeSwedishPhone(phone)) next.phone = FIELD_ERRORS.phone;
    if (!Number.isInteger(amountKr) || amountKr < 100 || amountKr > 20_000) next.amount = FIELD_ERRORS.amount;
    if (message.trim().length > MESSAGE_MAX) next.message = FIELD_ERRORS.message;
    return next;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const found = validate();
    setErrors(found);
    const first = (Object.keys(found) as Field[])[0];
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/giftcards/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          amountKr,
          recipientName,
          message,
          website,
        }),
      });
      if (response.ok) {
        track("giftcard_request");
        countFunnelStep("giftcard_requested");
        setDoneEmail(email.trim());
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        error?: { code?: string; message?: string };
      } | null;
      const code = data?.error?.code;
      const text = data?.error?.message ?? `Något gick fel. Försök igen eller ring ${CONTACT_PHONE_DISPLAY}.`;
      if (code && code in FIELD_ERRORS) {
        setErrors({ [code as Field]: text });
        document.getElementById(`${id}-${code}`)?.focus();
      } else {
        setFormError(text);
      }
    } catch {
      setFormError(`Beställningen kom inte fram. Kontrollera anslutningen och försök igen, eller ring ${CONTACT_PHONE_DISPLAY}.`);
    } finally {
      setBusy(false);
    }
  }

  if (doneEmail) {
    return (
      <div className="rounded-3xl border border-success/30 bg-success/10 p-6 sm:p-8" data-no-track>
        <p
          ref={doneRef}
          tabIndex={-1}
          role="status"
          className="headline-display flex items-center gap-3 text-2xl font-bold text-text-primary focus:outline-none"
        >
          <CircleCheckIcon className="size-7 shrink-0 text-success" aria-hidden="true" />
          Tack, vi har tagit emot din beställning
        </p>
        <p className="mt-4 text-text-secondary">
          Teo hör av sig om betalningen. När presentkortet är betalt mejlar vi det som PDF till{" "}
          <strong className="text-text-primary">{doneEmail}</strong>, klart att skriva ut eller skicka vidare.
        </p>
        <p className="mt-3 text-text-secondary">
          Du får inget mejl från oss förrän presentkortet är betalt, så den här sidan är din bekräftelse.
        </p>
        <p className="mt-3 text-sm text-text-muted">
          Vill du hellre ringa? <a className="text-beam hover:underline" href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_DISPLAY}</a>
        </p>
      </div>
    );
  }

  const fieldError = (field: Field) =>
    errors[field] ? (
      <p id={`${id}-${field}-err`} className="mt-1 text-sm font-medium text-pulse-hot">
        {errors[field]}
      </p>
    ) : null;

  const describedBy = (field: Field) => (errors[field] ? `${id}-${field}-err` : undefined);

  return (
    // data-no-track: the heatmap's typed-text capture skips this form.
    <form className="glass-panel rounded-3xl p-6 sm:p-8" noValidate onSubmit={submit} data-no-track>
      <fieldset>
        <legend className="headline-display text-xl font-bold text-text-primary">Belopp</legend>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {PRESETS.map((item) => {
            const active = preset === item.id;
            return (
              <label
                key={item.id}
                className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-beam ${
                  active ? "border-beam bg-beam/10" : "border-white/10 hover:border-beam/50"
                }`}
              >
                <input
                  type="radio"
                  name={`${id}-amount`}
                  value={item.id}
                  className="sr-only"
                  checked={active}
                  onChange={() => {
                    setPreset(item.id);
                    setErrors((current) => ({ ...current, amount: undefined }));
                  }}
                />
                <span className="text-sm text-text-secondary">{item.label}</span>
                <span className="font-display text-lg font-bold text-text-primary">
                  {formatOre(item.kr * 100)}
                </span>
              </label>
            );
          })}
          <label
            className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-beam ${
              preset === "other" ? "border-beam bg-beam/10" : "border-white/10 hover:border-beam/50"
            }`}
          >
            <input
              type="radio"
              name={`${id}-amount`}
              value="other"
              className="sr-only"
              checked={preset === "other"}
              onChange={() => {
                setPreset("other");
                window.setTimeout(() => document.getElementById(`${id}-amount`)?.focus(), 0);
              }}
            />
            <span className="text-sm text-text-secondary">Eget belopp</span>
            <span className="font-display text-sm font-semibold text-text-muted">100–20 000 kr</span>
          </label>
        </div>
        {preset === "other" ? (
          <label className="mt-3 block text-xs text-text-muted" htmlFor={`${id}-amount`}>
            Belopp i kronor
            <input
              id={`${id}-amount`}
              className="booking-field mt-1"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              placeholder="T.ex. 500"
              value={otherKr}
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={describedBy("amount")}
              onChange={(event) => {
                setOtherKr(event.target.value.replace(/[^\d]/g, ""));
                setErrors((current) => ({ ...current, amount: undefined }));
              }}
            />
          </label>
        ) : null}
        {fieldError("amount")}
      </fieldset>

      <fieldset className="mt-8">
        <legend className="headline-display text-xl font-bold text-text-primary">Dina uppgifter</legend>
        <p className="mt-1 text-sm text-text-secondary">Till dig som köper. Teo kontaktar dig om betalningen.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
          <label className="block text-xs text-text-muted" htmlFor={`${id}-name`}>
            Namn
            <input
              id={`${id}-name`}
              className="booking-field mt-1"
              type="text"
              autoComplete="name"
              maxLength={120}
              value={name}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy("name")}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {fieldError("name")}
          </div>
          <div>
          <label className="block text-xs text-text-muted" htmlFor={`${id}-email`}>
            E-post
            <input
              id={`${id}-email`}
              className="booking-field mt-1"
              type="email"
              autoComplete="email"
              maxLength={200}
              value={email}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describedBy("email")}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {fieldError("email")}
          </div>
          <div>
          <label className="block text-xs text-text-muted" htmlFor={`${id}-phone`}>
            Telefon
            <input
              id={`${id}-phone`}
              className="booking-field mt-1"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={40}
              placeholder="070-123 45 67"
              value={phone}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={describedBy("phone")}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          {fieldError("phone")}
          </div>
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="headline-display text-xl font-bold text-text-primary">
          På kortet <span className="text-sm font-normal text-text-muted">(valfritt)</span>
        </legend>
        <div className="mt-4 grid gap-3">
          <label className="block text-xs text-text-muted" htmlFor={`${id}-recipient`}>
            Till
            <input
              id={`${id}-recipient`}
              className="booking-field mt-1"
              type="text"
              autoComplete="off"
              maxLength={120}
              placeholder="Mottagarens namn"
              value={recipientName}
              onChange={(event) => setRecipientName(event.target.value)}
            />
          </label>
          <div>
          <label className="block text-xs text-text-muted" htmlFor={`${id}-message`}>
            Hälsning
            <textarea
              id={`${id}-message`}
              className="booking-field mt-1 min-h-24 resize-y"
              maxLength={MESSAGE_MAX}
              placeholder="T.ex. God jul! Nu ser du vägen igen."
              value={message}
              aria-invalid={errors.message ? true : undefined}
              aria-describedby={`${id}-message-count${errors.message ? ` ${id}-message-err` : ""}`}
              onChange={(event) => setMessage(event.target.value)}
            />
            <span id={`${id}-message-count`} className="mt-1 block text-right text-xs text-text-muted">
              {message.length}/{MESSAGE_MAX}
            </span>
          </label>
          {fieldError("message")}
          </div>
        </div>
      </fieldset>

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

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary">
          Att betala:{" "}
          <strong className="font-display text-lg text-text-primary">
            {Number.isInteger(amountKr) && amountKr >= 100 && amountKr <= 20_000 ? formatOre(amountKr * 100) : "–"}
          </strong>
          <span className="block text-xs text-text-muted">Inget betalas här. Teo hör av sig om betalningen.</span>
        </p>
        <button
          type="submit"
          aria-disabled={busy || undefined}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-beam bg-beam px-7 py-3 font-display text-sm font-semibold text-void shadow-[0_0_30px_rgba(255,243,38,0.18)] transition-colors hover:border-white hover:bg-void hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beam"
        >
          {busy ? "Skickar…" : "Beställ presentkort"}
        </button>
      </div>
      <p className="mt-4 text-xs text-text-muted">
        Vi använder uppgifterna för att ordna presentkortet och betalningen, och skriver ut namn och hälsning på kortet.{" "}
        <Link href="/integritetspolicy" className="text-beam underline-offset-4 hover:underline">
          Integritet
        </Link>
      </p>
    </form>
  );
}
