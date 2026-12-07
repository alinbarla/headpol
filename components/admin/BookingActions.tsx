"use client";

import { useActionState } from "react";
import {
  cancelBookingAction,
  deleteAllExpiredBookingsAction,
  deleteBookingAction,
  markPaidOnSiteAction,
  rescheduleBookingAction,
  setBookingStatusAction,
  updateNotesAction,
  type ActionState,
} from "@/app/admin/actions";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Textarea } from "@/components/shadcn/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Trash2Icon } from "lucide-react";
import { formatOre, fromDbTime } from "@/lib/booking";
import type { BookingRecord } from "@/lib/supabase/server";

const initial: ActionState = { ok: true };

export function RescheduleCard({ booking }: { booking: BookingRecord }) {
  const [state, formAction] = useActionState(rescheduleBookingAction, initial);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Reschedule</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionToast state={state} />
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="id" value={booking.id} />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="reschedule-date">Date</Label>
              <Input
                id="reschedule-date"
                name="date"
                type="date"
                required
                defaultValue={booking.booking_date}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reschedule-time">Time</Label>
              <Input
                id="reschedule-time"
                name="time"
                type="time"
                step={3600}
                required
                defaultValue={booking.booking_time.slice(0, 5)}
              />
            </div>
          </div>
          <NotifyToggle id="reschedule-notify" />
          <SubmitButton className="w-full" pendingLabel="Moving…">
            Move booking
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

export function StatusCard({ booking }: { booking: BookingRecord }) {
  const [state, formAction] = useActionState(setBookingStatusAction, initial);

  const options: Array<{ value: string; label: string }> = [
    { value: "confirmed", label: "To do" },
    { value: "completed", label: "Completed" },
    { value: "no_show", label: "No-show" },
    { value: "pending", label: "Unconfirmed" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Status</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionToast state={state} />
        <div className="grid grid-cols-2 gap-2">
          {options.map((option) => (
            <form key={option.value} action={formAction}>
              <input type="hidden" name="id" value={booking.id} />
              <input type="hidden" name="status" value={option.value} />
              <SubmitButton
                variant={booking.status === option.value ? "default" : "outline"}
                className="w-full"
                disabled={booking.status === option.value}
                pendingLabel="…"
              >
                {option.label}
              </SubmitButton>
            </form>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function CancelCard({ booking }: { booking: BookingRecord }) {
  const [state, formAction] = useActionState(cancelBookingAction, initial);

  if (booking.status === "cancelled" || booking.status === "expired") {
    return null;
  }

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-sm text-destructive">Cancel</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionToast state={state} />
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="id" value={booking.id} />
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Reason</Label>
            <Input
              id="cancel-reason"
              name="reason"
              maxLength={500}
              placeholder="Customer rebooked, rain, illness…"
            />
          </div>
          <NotifyToggle id="cancel-notify" />
          <SubmitButton
            variant="destructive"
            className="w-full"
            pendingLabel="Cancelling…"
          >
            Cancel booking
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

export function DeleteBookingCard({ booking }: { booking: BookingRecord }) {
  const [state, formAction] = useActionState(deleteBookingAction, initial);

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-sm text-destructive">Delete</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionToast state={state} />
        <p className="mb-3 text-sm text-muted-foreground">
          Removes this booking from the calendar and lists, including payment
          history here. This cannot be undone
.
        </p>
        <form
          action={formAction}
          onSubmit={(event) => {
            const when = `${booking.booking_date} ${fromDbTime(booking.booking_time)}`;
            const name = booking.customer_name ?? "this booking";
            if (
              !window.confirm(
`Delete ${name} on ${when}? This cannot be undone.`
              )
            ) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="id" value={booking.id} />
          <SubmitButton
            variant="destructive"
            className="w-full"
            pendingLabel="Deleting…"
          >
            Delete permanently
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

export function DeleteBookingButton({
  booking,
}: {
  booking: BookingRecord;
}) {
  const [state, formAction] = useActionState(deleteBookingAction, initial);

  return (
    <form
      action={formAction}
      className="flex items-center"
      onSubmit={(event) => {
        const when = `${booking.booking_date} ${fromDbTime(booking.booking_time)}`;
        const name = booking.customer_name ?? "this booking";
        if (!window.confirm(`Delete ${name} on ${when}? This cannot be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      <ActionToast state={state} />
      <input type="hidden" name="id" value={booking.id} />
      <input type="hidden" name="stay" value="1" />
      <SubmitButton
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        pendingLabel="…"
        aria-label={`Delete ${booking.customer_name ?? "booking"}`}
      >
        <Trash2Icon />
      </SubmitButton>
    </form>
  );
}

export function DeleteAllExpiredForm() {
  const [state, formAction] = useActionState(
    deleteAllExpiredBookingsAction,
    initial
  );

  return (
    <form
      action={formAction}
      className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center"
      onSubmit={(event) => {
        if (
          !window.confirm(
            "Delete every expired booking permanently? This cannot be undone."
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <ActionToast state={state} />
      <SubmitButton
        variant="destructive"
        size="sm"
        pendingLabel="Deleting…"
      >
        Delete all expired
      </SubmitButton>
    </form>
  );
}

export function NotesCard({ booking }: { booking: BookingRecord }) {
  const [state, formAction] = useActionState(updateNotesAction, initial);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Internal notes</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionToast state={state} />
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="id" value={booking.id} />
          <Textarea
            name="notes"
            rows={4}
            maxLength={2000}
            defaultValue={booking.internal_notes ?? ""}
            placeholder="Door code, car model, where the car is parked, customer requests…"
          />
          <SubmitButton variant="outline" className="w-full">
            Save note
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

export function PaymentCard({ booking }: { booking: BookingRecord }) {
  const [manualState, manualAction] = useActionState(
    markPaidOnSiteAction,
    initial
  );
  const unpaid =
    booking.payment_status === "unpaid" ||
    booking.payment_status === "awaiting_payment";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Payment</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ActionToast state={manualState} />

        {unpaid && (
          <form action={manualAction} className="space-y-3">
            <input type="hidden" name="id" value={booking.id} />
            <input
              type="hidden"
              name="amountOre"
              value={String(booking.price_ore)}
            />
            <div className="space-y-1.5">
              <Label htmlFor="paid-method">Record payment manually</Label>
              <p className="text-xs text-muted-foreground">
                Customers pay after the job. Record how they paid once it is
                done.
                {booking.discount_ore > 0
                  ? ` A gift card already took ${formatOre(booking.discount_ore)} off.`
                  : ""}
              </p>
              <Select name="method" defaultValue="swish_manual">
                <SelectTrigger id="paid-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="swish_manual">Swish</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card_manual">Card terminal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <SubmitButton variant="outline" className="w-full">
              Mark as paid ({formatOre(booking.price_ore)})
            </SubmitButton>
          </form>
        )}

      </CardContent>
    </Card>
  );
}

function NotifyToggle({ id }: { id: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        name="notify"
        defaultChecked
        className="size-4 accent-[var(--primary)]"
      />
      Notify the customer by email
    </label>
  );
}
