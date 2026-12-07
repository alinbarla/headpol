"use client";

import { COMBO_SAVINGS_ORE, PPF_ADD_ON_ORE, salesCopy } from "@/components/booking/salesCopy";

/**
 * One-click PPF upsell, shown once polishing is the chosen service. Adding it
 * switches the booking to the polering-ppf combo (catalog price); the same
 * card then offers "Ångra" to go back. Prices are the catalog's: the extra is
 * combo minus polishing, the saving is `COMBO_SAVINGS_ORE`.
 */
export function PpfAddOn({
  locale,
  added,
  onAdd,
  onUndo,
}: {
  locale: string;
  /** The combo is selected because this card put it there. */
  added: boolean;
  onAdd: () => void;
  onUndo: () => void;
}) {
  const copy = salesCopy(locale);

  return (
    <div
      className="mt-4 flex flex-col gap-3 rounded-2xl border border-beam/40 bg-beam/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      data-testid="ppf-add-on"
    >
      <div className="min-w-0">
        {added ? (
          <p role="status" className="text-sm font-semibold text-text-primary">
            {copy.addOnAdded}
          </p>
        ) : (
          <>
            <p className="font-display text-base font-semibold text-text-primary">
              {copy.addOnTitle}{" "}
              <span className="text-beam">{copy.addOnPrice(PPF_ADD_ON_ORE)}</span>
            </p>
            <p className="mt-0.5 text-xs text-text-secondary">
              {copy.addOnSaves(COMBO_SAVINGS_ORE)}
            </p>
          </>
        )}
      </div>
      {added ? (
        <button
          type="button"
          onClick={onUndo}
          className="min-h-11 cursor-pointer rounded-xl border border-white/15 px-4 text-sm font-medium text-text-secondary transition-colors hover:border-beam hover:text-text-primary"
        >
          {copy.addOnUndo}
        </button>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          className="min-h-11 cursor-pointer rounded-xl border border-beam bg-beam px-4 text-sm font-semibold text-void transition-opacity hover:opacity-90"
        >
          {copy.addOnButton}
        </button>
      )}
    </div>
  );
}
