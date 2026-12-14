import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import type { BookingStepsData } from "@/lib/admin/bookingSteps";
import type { FunnelStep } from "@/lib/analytics/funnelSteps";

/** The booking form, in order; each rate is against the step before. */
const FORM_STEPS: { step: FunnelStep; label: string }[] = [
  { step: "booking_seen", label: "Saw the booking form" },
  { step: "date_picked", label: "Picked a date" },
  { step: "time_picked", label: "Picked a time" },
  { step: "details_started", label: "Started details" },
  { step: "submit_clicked", label: "Pressed Book" },
];

/** Other ways in or out of a sale. */
const OTHER_STEPS: { step: FunnelStep; label: string }[] = [
  { step: "sticky_book_clicked", label: "Tapped the mobile Book bar" },
  { step: "phone_clicked", label: "Tapped the phone number" },
  { step: "chat_opened", label: "Opened the chat" },
  { step: "callback_sent", label: "Asked for a call back" },
  { step: "giftcard_requested", label: "Asked for a gift card" },
  { step: "quote_sent", label: "Sent a business quote" },
];

function rate(value: number, previous: number): string {
  if (previous <= 0) return "—";
  return `${Math.round((value / previous) * 100)}%`;
}

export function BookingStepsCard({ data }: { data: BookingStepsData }) {
  const { steps } = data;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">
          Booking steps · last {data.days} days
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Where visitors stop in the booking form. Counted without cookies, so
          every visitor is in it; a visitor who repeats a step counts again.
        </p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {data.failed ? (
          <p className="text-sm text-muted-foreground">
            Could not load the step counts right now.
          </p>
        ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Step</th>
              <th className="px-3 py-2 text-right font-medium">Mobile</th>
              <th className="px-3 py-2 text-right font-medium">Desktop</th>
              <th className="px-3 py-2 text-right font-medium">Total</th>
              <th className="px-3 py-2 text-right font-medium">Of step before</th>
            </tr>
          </thead>
          <tbody>
            {FORM_STEPS.map(({ step, label }, index) => {
              const counts = steps[step];
              const before = index > 0 ? steps[FORM_STEPS[index - 1].step].total : 0;
              return (
                <tr key={step} className="border-b border-border/60">
                  <td className="px-3 py-2">{label}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{counts.mobile}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{counts.desktop}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{counts.total}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {index > 0 ? rate(counts.total, before) : ""}
                  </td>
                </tr>
              );
            })}
            {OTHER_STEPS.map(({ step, label }) => {
              const counts = steps[step];
              return (
                <tr key={step} className="border-b border-border/60 text-muted-foreground">
                  <td className="px-3 py-2">{label}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{counts.mobile}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{counts.desktop}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{counts.total}</td>
                  <td className="px-3 py-2" />
                </tr>
              );
            })}
          </tbody>
        </table>
        )}
      </CardContent>
    </Card>
  );
}
