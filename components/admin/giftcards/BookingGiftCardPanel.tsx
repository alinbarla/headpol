"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/admin/actions";
import {
  addGiftCardToBookingAction,
  applyGiftCardCodeAction,
  removeGiftCardCodeAction,
} from "@/app/admin/gift-cards/actions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { GiftCardActions } from "@/components/admin/giftcards/GiftCardActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Textarea } from "@/components/shadcn/textarea";
import { formatOre } from "@/lib/booking";
import { KIND_LABELS_EN } from "@/lib/giftcards/rules";
import type { GiftCardKind, GiftCardStatus, RedemptionStatus } from "@/lib/giftcards/types";

const initial: ActionState = { ok: true };

export type BookingPanelCard = {
  id: string;
  code: string;
  kind: GiftCardKind;
  status: GiftCardStatus;
  value_ore: number;
  owner_email: string | null;
  recipient_name: string | null;
  email_sent_at: string | null;
  email_error: string | null;
};

export function BookingGiftCardPanel({
  bookingId,
  bookingStatus,
  applied,
  issued,
}: {
  bookingId: string;
  bookingStatus: string;
  applied: { code: string; kind: GiftCardKind | null; amountOre: number; status: RedemptionStatus } | null;
  issued: BookingPanelCard[];
}) {
  const closed = bookingStatus === "cancelled" || bookingStatus === "expired";
  const canApply =
    !closed && bookingStatus !== "completed" && bookingStatus !== "no_show" && (!applied || applied.status === "released");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Gift cards</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Code on this booking</h3>
          {applied && applied.status !== "released" ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <span className="font-mono">{applied.code}</span>
                {applied.kind ? <span className="text-muted-foreground"> · {KIND_LABELS_EN[applied.kind]}</span> : null}
                <span className="text-muted-foreground">
                  {" "}
                  · {applied.status === "redeemed" ? "used" : "reserved, spent when the job is Completed"}
                </span>
              </span>
              <span className="font-medium tabular-nums">−{formatOre(applied.amountOre)}</span>
            </div>
          ) : (
            <p className="text-muted-foreground">
              {applied?.status === "released" ? `${applied.code} was released. ` : ""}No code applied.
            </p>
          )}
          {applied?.status === "reserved" ? <RemoveCodeForm bookingId={bookingId} code={applied.code} /> : null}
          {canApply ? <ApplyCodeForm bookingId={bookingId} /> : null}
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cards from this job</h3>
          {issued.length === 0 ? (
            <p className="text-muted-foreground">
              None yet. The giveaway card is emailed when the job is marked Completed.
            </p>
          ) : (
            <ul className="space-y-3">
              {issued.map((card) => (
                <li key={card.id} className="space-y-2 rounded-lg border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <Link href={`/gift-cards?q=${encodeURIComponent(card.code)}`} className="font-mono text-primary hover:underline">
                        {card.code}
                      </Link>
                      <span className="text-muted-foreground">
                        {" "}
                        · {KIND_LABELS_EN[card.kind]} · {card.status}
                        {card.recipient_name ? ` · for ${card.recipient_name}` : ""}
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">{formatOre(card.value_ore)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {card.email_sent_at
                      ? "Emailed"
                      : card.status === "pending"
                        ? "Issued and emailed when the job is Completed"
                        : "Not emailed"}
                  </p>
                  {card.email_error ? (
                    <p className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-xs text-red-200">
                      Email failed: {card.email_error}
                    </p>
                  ) : null}
                  <GiftCardActions id={card.id} code={card.code} status={card.status} hasEmail={Boolean(card.owner_email)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {!closed ? (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Add gift card to this job</h3>
            <p className="text-xs text-muted-foreground">
              The customer buys a gift card and pays it with the job. Its value is added to
              the amount to collect; the card is emailed to the customer when the job is Completed.
            </p>
            <AddToJobForm bookingId={bookingId} />
          </section>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ApplyCodeForm({ bookingId }: { bookingId: string }) {
  const [state, formAction] = useActionState(applyGiftCardCodeAction, initial);
  return (
    <form action={formAction} className="flex gap-2">
      <ActionToast state={state} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <Input name="code" placeholder="SP-XXXX-XXXX" maxLength={40} autoComplete="off" className="font-mono uppercase" aria-label="Gift card code" />
      <SubmitButton variant="outline" pendingLabel="Checking…">
        Apply
      </SubmitButton>
    </form>
  );
}

function RemoveCodeForm({ bookingId, code }: { bookingId: string; code: string }) {
  const [state, formAction] = useActionState(removeGiftCardCodeAction, initial);
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Remove ${code} from this booking? The booking goes back to full price.`)) {
          event.preventDefault();
        }
      }}
    >
      <ActionToast state={state} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <SubmitButton size="sm" variant="ghost" className="text-muted-foreground" pendingLabel="…">
        Remove code
      </SubmitButton>
    </form>
  );
}

function AddToJobForm({ bookingId }: { bookingId: string }) {
  const [state, formAction] = useActionState(addGiftCardToBookingAction, initial);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && state.message) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <ActionToast state={state} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="addgc-value">Value (kr)</Label>
          <Input id="addgc-value" name="value" type="number" inputMode="numeric" min={100} max={20000} step={1} required placeholder="500" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="addgc-recipient">Recipient (optional)</Label>
          <Input id="addgc-recipient" name="recipientName" maxLength={120} autoComplete="off" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="addgc-message">Message on the card (optional, Swedish)</Label>
        <Textarea id="addgc-message" name="message" rows={2} maxLength={300} />
      </div>
      <SubmitButton variant="outline" className="w-full" pendingLabel="Adding…">
        Add gift card to this job
      </SubmitButton>
    </form>
  );
}
