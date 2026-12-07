"use client";

import { useActionState } from "react";
import { DownloadIcon, MailIcon, SendIcon, XCircleIcon } from "lucide-react";
import type { ActionState } from "@/app/admin/actions";
import {
  cancelGiftCardAction,
  issueGiftCardAction,
  resendGiftCardAction,
} from "@/app/admin/gift-cards/actions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Button } from "@/components/shadcn/button";
import type { GiftCardStatus } from "@/lib/giftcards/types";

const initial: ActionState = { ok: true };

/** Issue & send / Resend / Download PDF / Cancel for one card. */
export function GiftCardActions({
  id,
  code,
  status,
  hasEmail,
}: {
  id: string;
  code: string;
  status: GiftCardStatus;
  hasEmail: boolean;
}) {
  const [issueState, issueAction] = useActionState(issueGiftCardAction, initial);
  const [resendState, resendAction] = useActionState(resendGiftCardAction, initial);
  const [cancelState, cancelAction] = useActionState(cancelGiftCardAction, initial);

  return (
    <div className="flex flex-wrap gap-2">
      <ActionToast state={issueState} />
      <ActionToast state={resendState} />
      <ActionToast state={cancelState} />

      {status === "pending" ? (
        <form
          action={issueAction}
          onSubmit={(event) => {
            const note = hasEmail ? "and email it" : "(no email on the card: download the PDF after)";
            if (!window.confirm(`Issue ${code} ${note}? Only do this once it is paid.`)) event.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={id} />
          <SubmitButton size="sm" pendingLabel="Sending…">
            <SendIcon className="size-4" />
            Issue &amp; send
          </SubmitButton>
        </form>
      ) : null}

      {status === "active" ? (
        <form action={resendAction}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton size="sm" variant="outline" pendingLabel="Sending…" disabled={!hasEmail}>
            <MailIcon className="size-4" />
            Resend
          </SubmitButton>
        </form>
      ) : null}

      {status === "active" || status === "used" ? (
        <Button asChild size="sm" variant="outline">
          <a href={`/api/admin/gift-cards/${id}/pdf`} download>
            <DownloadIcon className="size-4" />
            PDF
          </a>
        </Button>
      ) : null}

      {status === "pending" || status === "active" ? (
        <form
          action={cancelAction}
          onSubmit={(event) => {
            if (!window.confirm(`Cancel ${code}? It can't be used after this.`)) event.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={id} />
          <SubmitButton
            size="sm"
            variant="ghost"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            pendingLabel="…"
          >
            <XCircleIcon className="size-4" />
            Cancel card
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
