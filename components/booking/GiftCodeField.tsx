"use client";

import { useId, useRef } from "react";
import { CircleCheckIcon, GiftIcon } from "lucide-react";

type Labels = {
  toggle: string;
  label: string;
  placeholder: string;
  apply: string;
  checking: string;
  remove: string;
  appliedHint: string;
  appliedLine: string;
};

/**
 * "Har du ett presentkort?" in the booking form: a quiet link that opens a
 * code field with an "Använd" button. The parent owns the state and the
 * check; this only draws it. `data-no-track` keeps the code (a bearer
 * secret) out of the heatmap's typed-text capture.
 */
export function GiftCodeField({
  open,
  onOpen,
  value,
  onChange,
  onApply,
  onRemove,
  checking,
  applied,
  error,
  labels,
}: {
  open: boolean;
  onOpen: () => void;
  value: string;
  onChange: (value: string) => void;
  onApply: () => void;
  onRemove: () => void;
  checking: boolean;
  applied: boolean;
  error: string | null;
  labels: Labels;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const panelId = `${id}-panel`;
  const messageId = `${id}-message`;

  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        onClick={() => {
          onOpen();
          window.setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-beam underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beam"
      >
        <GiftIcon className="size-4" aria-hidden="true" />
        {labels.toggle}
      </button>
    );
  }

  return (
    <div
      id={panelId}
      data-no-track
      className="mt-3 rounded-2xl border border-white/10 bg-void-surface/50 px-4 py-3"
    >
      <label htmlFor={`${id}-code`} className="flex items-center gap-2 text-xs text-text-muted">
        <GiftIcon className="size-3.5 text-beam" aria-hidden="true" />
        {labels.label}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          ref={inputRef}
          id={`${id}-code`}
          className="booking-field min-w-0 flex-1 font-mono uppercase tracking-[0.12em]"
          type="text"
          name="gift-code"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={14}
          placeholder={labels.placeholder}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || applied ? messageId : undefined}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (value.trim() && !checking) onApply();
            }
          }}
        />
        <button
          type="button"
          onClick={onApply}
          disabled={!value.trim() || checking}
          className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-beam px-4 text-sm font-semibold text-beam transition-colors hover:bg-beam hover:text-void disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent disabled:hover:text-beam"
        >
          {checking ? labels.checking : labels.apply}
        </button>
      </div>

      <div aria-live="polite">
        {applied ? (
          <div id={messageId} className="mt-2 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-success">
              <CircleCheckIcon className="size-4" aria-hidden="true" />
              {labels.appliedLine}
            </p>
            <p className="mt-0.5 text-xs text-text-muted">{labels.appliedHint}</p>
          </div>
        ) : null}
        {error ? (
          <p id={messageId} role="alert" className="mt-2 text-sm font-medium text-pulse-hot">
            {error}
          </p>
        ) : null}
      </div>

      {value.trim() ? (
        <button
          type="button"
          onClick={onRemove}
          className="mt-1 min-h-9 cursor-pointer text-xs text-text-secondary underline underline-offset-4 hover:text-beam"
        >
          {labels.remove}
        </button>
      ) : null}
    </div>
  );
}
