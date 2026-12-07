"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/admin/actions";
import { createGiftCardAction } from "@/app/admin/gift-cards/actions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Textarea } from "@/components/shadcn/textarea";

const initial: ActionState = { ok: true };

/** Sell a gift card by hand (paid by Swish or cash). */
export function CreateGiftCardForm() {
  const [state, formAction] = useActionState(createGiftCardAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && state.message) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <ActionToast state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gc-value">Value (kr)</Label>
          <Input id="gc-value" name="value" type="number" inputMode="numeric" min={100} max={20000} step={1} required placeholder="500" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gc-owner-name">Buyer name</Label>
          <Input id="gc-owner-name" name="ownerName" maxLength={120} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gc-owner-email">Buyer email (gets the PDF)</Label>
          <Input id="gc-owner-email" name="ownerEmail" type="email" maxLength={200} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gc-owner-phone">Buyer phone</Label>
          <Input id="gc-owner-phone" name="ownerPhone" type="tel" maxLength={40} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gc-recipient">Recipient name on the card (optional)</Label>
          <Input id="gc-recipient" name="recipientName" maxLength={120} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gc-note">Internal note (optional)</Label>
          <Input id="gc-note" name="note" maxLength={500} placeholder="Paid by Swish 12 Dec" autoComplete="off" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gc-message">Message on the card (optional, Swedish)</Label>
        <Textarea id="gc-message" name="message" rows={2} maxLength={300} placeholder="Grattis på födelsedagen!" />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">When</legend>
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input type="radio" name="mode" value="issue" defaultChecked className="mt-0.5 size-4 accent-[var(--primary)]" />
          <span>
            Issue and send now <span className="text-muted-foreground">(already paid)</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input type="radio" name="mode" value="pending" className="mt-0.5 size-4 accent-[var(--primary)]" />
          <span>
            Pending until paid <span className="text-muted-foreground">(press Issue &amp; send later)</span>
          </span>
        </label>
      </fieldset>
      <SubmitButton className="w-full sm:w-auto" pendingLabel="Creating…">
        Create gift card
      </SubmitButton>
    </form>
  );
}
