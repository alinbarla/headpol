"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/app/admin/actions";
import { sendLeadFollowupAction } from "@/app/admin/mail-list/actions";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Textarea } from "@/components/shadcn/textarea";
import type { LeadRow } from "@/lib/leads/data";
import {
  FOLLOWUP_BODY_MAX,
  FOLLOWUP_SUBJECT_MAX,
  buildLeadFollowup,
} from "@/lib/leads/followup";
import { formatTimestamp } from "@/lib/time";

const initial: ActionState = { ok: true };

/** One lead's editable follow-up. Rendered only while open, so every open starts from the template. */
export function FollowupDialog({
  lead,
  siteUrl,
  onClose,
}: {
  lead: LeadRow;
  siteUrl: string;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <FollowupForm lead={lead} siteUrl={siteUrl} onSent={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function FollowupForm({
  lead,
  siteUrl,
  onSent,
}: {
  lead: LeadRow;
  siteUrl: string;
  onSent: () => void;
}) {
  const [draft] = useState(() => buildLeadFollowup(lead, siteUrl));
  const alreadySent = Boolean(lead.followup_sent_at);
  const [confirmed, setConfirmed] = useState(false);

  const [state, formAction, pending] = useActionState(
    async (prev: ActionState, formData: FormData): Promise<ActionState> => {
      const result = await sendLeadFollowupAction(prev, formData);
      if (result.ok) {
        toast.success(result.message ?? "Follow-up sent");
        onSent();
      } else if (result.message) {
        toast.error(result.message);
      }
      return result;
    },
    initial
  );

  const who = lead.name?.trim() || lead.email;

  return (
    <form action={formAction} className="grid min-w-0 gap-4">
      <DialogHeader>
        <DialogTitle>{alreadySent ? "Send again" : "Send follow-up"}</DialogTitle>
        <DialogDescription>
          One personal email to {who} about their unfinished booking. Edit it
          as you like; replies come to your mailbox.
        </DialogDescription>
      </DialogHeader>

      <input type="hidden" name="id" value={lead.id} />
      <input type="hidden" name="seen" value={lead.followup_sent_at ?? ""} />

      <div className="grid gap-1 text-sm">
        <span className="text-muted-foreground">To</span>
        <span className="break-all font-medium">{lead.email}</span>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`followup-subject-${lead.id}`}>Subject</Label>
        <Input
          id={`followup-subject-${lead.id}`}
          name="subject"
          defaultValue={draft.subject}
          maxLength={FOLLOWUP_SUBJECT_MAX}
          required
          autoComplete="off"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`followup-body-${lead.id}`}>Message</Label>
        <Textarea
          id={`followup-body-${lead.id}`}
          name="body"
          defaultValue={draft.body}
          maxLength={FOLLOWUP_BODY_MAX}
          required
          rows={12}
          className="max-h-[45dvh] min-h-48 overflow-y-auto"
        />
        <p className="text-xs text-muted-foreground">
          {draft.productId
            ? "Service and price come from the page they were on."
            : "They weren't on a service page, so the polishing price is used."}{" "}
          Sent as plain text plus a matching simple HTML version, no tracking.
        </p>
      </div>

      {alreadySent && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <p>
            You already followed up on {formatTimestamp(lead.followup_sent_at)}.
            One follow-up is normally the limit for these leads.
          </p>
          <label className="mt-2 flex items-start gap-2">
            <input
              type="checkbox"
              name="resend"
              value="1"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 size-4"
            />
            <span>Send again anyway</span>
          </label>
        </div>
      )}

      {!state.ok && state.message && (
        <p className="text-sm text-destructive" role="alert">
          {state.message}
        </p>
      )}

      <DialogFooter className="gap-2">
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pendingLabel="Sending…" disabled={pending || (alreadySent && !confirmed)}>
          {alreadySent ? "Send again" : "Send follow-up"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
