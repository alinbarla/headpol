"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin/actions";
import { saveCallbackNoteAction, setCallbackStatusAction } from "@/app/admin/callbacks/actions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Textarea } from "@/components/shadcn/textarea";
import type { CallbackStatus } from "@/lib/callbacks/shared";

const initial: ActionState = { ok: true };

const BUTTONS: Array<{ status: CallbackStatus; label: string }> = [
  { status: "called", label: "Called" },
  { status: "no_answer", label: "No answer" },
  { status: "booked", label: "Booked" },
  { status: "closed", label: "Closed" },
];

/** Status buttons for one callback request. "Reopen" puts it back to New. */
export function CallbackStatusButtons({ id, status }: { id: string; status: CallbackStatus }) {
  const [state, formAction] = useActionState(setCallbackStatusAction, initial);
  const buttons = status === "new" ? BUTTONS : [...BUTTONS.filter((b) => b.status !== status), { status: "new" as const, label: "Reopen" }];

  return (
    <div className="flex flex-wrap gap-1.5">
      <ActionToast state={state} />
      {buttons.map((button) => (
        <form key={button.status} action={formAction}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={button.status} />
          <SubmitButton size="sm" variant={button.status === "new" ? "ghost" : "outline"} pendingLabel="…">
            {button.label}
          </SubmitButton>
        </form>
      ))}
    </div>
  );
}

/** A short private note (what was said, when to try again). */
export function CallbackNoteForm({ id, note }: { id: string; note: string | null }) {
  const [state, formAction] = useActionState(saveCallbackNoteAction, initial);
  const [value, setValue] = useState(note ?? "");
  const [editing, setEditing] = useState(false);

  return (
    <div>
      {/* One toast in a fixed place, so switching views never repeats a message. */}
      <ActionToast state={state} />
      {editing ? (
        <form
          action={async (formData) => {
            formAction(formData);
            setEditing(false);
          }}
          className="space-y-2"
        >
          <input type="hidden" name="id" value={id} />
          <Textarea
            name="note"
            rows={2}
            maxLength={1000}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="e.g. Wants a Saturday, call after 17"
            aria-label="Note"
            autoFocus
          />
          <div className="flex items-center gap-3">
            <SubmitButton size="sm">Save note</SubmitButton>
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                setValue(note ?? "");
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="text-left text-xs text-muted-foreground hover:text-foreground"
          onClick={() => {
            setValue(note ?? "");
            setEditing(true);
          }}
        >
          {note ? (
            <>
              <span className="font-medium text-foreground">Note:</span> {note}
            </>
          ) : (
            "+ Add note"
          )}
        </button>
      )}
    </div>
  );
}
