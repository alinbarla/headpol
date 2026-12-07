import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import {
  getBookingById,
  getPaymentsForBooking,
} from "@/lib/admin/data";
import {
  ADMIN_LOCALE,
  BOOKING_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_TONE,
  SERVICE_LABELS,
  SOURCE_LABELS,
  STATUS_TONE,
  acquisitionLabel,
  mapsLink,
  paymentMethodLabel,
  telLink,
} from "@/lib/admin/labels";
import { formatOre, fromDbTime } from "@/lib/booking";
import { bookingConfirmationPath } from "@/lib/routes";
import { SITE_URL } from "@/lib/seo";
import { formatDateKey, formatTimestamp } from "@/lib/time";
import { getBookingGiftCards } from "@/lib/giftcards/admin";
import { getSlotDiscounts } from "@/lib/slotDeals/settings";
import { AdminShell } from "@/components/admin/AdminShell";
import { BookingGiftCardPanel } from "@/components/admin/giftcards/BookingGiftCardPanel";
import {
  CancelCard,
  DeleteBookingCard,
  NotesCard,
  PaymentCard,
  RescheduleCard,
  StatusCard,
} from "@/components/admin/BookingActions";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import { cn } from "@/lib/utils";
import {
  isInfrastructureReferrerHost,
  referrerSourceLabel,
} from "@/lib/attribution/constants";

export const dynamic = "force-dynamic";

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const booking = await getBookingById(id);
  if (!booking) notFound();

  const [payments, giftCards, slotDiscounts] = await Promise.all([
    getPaymentsForBooking(id),
    getBookingGiftCards(id).catch(() => ({ applied: null, issued: [] })),
    getSlotDiscounts([id]),
  ]);
  const slotDiscountOre = slotDiscounts.get(id) ?? 0;
  const addOnOre = giftCards.issued
    .filter((card) => card.kind === "paid" && card.status !== "cancelled")
    .reduce((sum, card) => sum + card.value_ore, 0);

  const phone = telLink(booking.customer_phone);
  const maps = mapsLink(booking.customer_address);
  const acquisition = acquisitionLabel(booking.acquisition_channel);
  const confirmationLink =
    booking.source === "web" ? bookingConfirmationPath(booking.id) : null;
  return (
    <AdminShell>
      <Link
        href="/admin/bookings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        All bookings
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {booking.customer_name ?? "No name"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDateKey(booking.booking_date, ADMIN_LOCALE)} ·{" "}
            {fromDbTime(booking.booking_time)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              STATUS_TONE[booking.status]
            )}
          >
            {BOOKING_STATUS_LABELS[booking.status]}
          </span>
          <span
            className={cn(
              "rounded-full border px-3 py-1 text-xs",
              PAYMENT_TONE[booking.payment_status]
            )}
          >
            {PAYMENT_STATUS_LABELS[booking.payment_status]}
          </span>
          <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            {SOURCE_LABELS[booking.source]}
          </span>
          {acquisition && (
            <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
              {acquisition}
            </span>
          )}
        </div>
      </div>

      {(phone || maps) && (
        <div className="mt-4 flex gap-2">
          {phone && (
            <a
              href={phone}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-secondary/50 text-sm font-medium hover:border-primary"
            >
              <PhoneIcon className="size-4" />
              Call {booking.customer_phone}
            </a>
          )}
          {maps && (
            <a
              href={maps}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-secondary/50 text-sm font-medium hover:border-primary"
            >
              <MapPinIcon className="size-4" />
              Navigate
            </a>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Customer details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Name" value={booking.customer_name} />
            <Row label="Phone" value={booking.customer_phone} />
            <Row label="Email" value={booking.customer_email} />
            <Row label="Address" value={booking.customer_address} />
            <Row
              label="Language"
              value={booking.locale === "en" ? "English" : "Swedish"}
            />
            <Row
              label="Service"
              value={SERVICE_LABELS[booking.service_id] ?? booking.service_id}
            />
            <Row
              label={
                booking.discount_ore > 0 || slotDiscountOre > 0 || addOnOre > 0
                  ? "To collect"
                  : "Price"
              }
              value={formatOre(booking.price_ore)}
            />
            {slotDiscountOre > 0 && (
              <Row label="Slot deal" value={`−${formatOre(slotDiscountOre)}`} />
            )}
            {booking.discount_ore > 0 && (
              <Row
                label="Gift card"
                value={`−${formatOre(booking.discount_ore)}${
                  giftCards.applied?.card?.code ? ` (${giftCards.applied.card.code})` : ""
                }`}
              />
            )}
            {addOnOre > 0 && (
              <Row label="Incl. gift cards bought" value={`+${formatOre(addOnOre)}`} />
            )}
            <Row label="Booked" value={formatTimestamp(booking.created_at)} />
            {confirmationLink && (
              <Row
                label="Confirmation"
                value={confirmationLink}
                href={`${SITE_URL}${confirmationLink}`}
              />
            )}
            {booking.cancelled_at && (
              <Row
                label="Cancelled"
                value={`${formatTimestamp(booking.cancelled_at)}${
                  booking.cancellation_reason
                    ? ` — ${booking.cancellation_reason}`
                    : ""
                }`}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Traffic</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row
              label="Channel"
              value={
                acquisition ??
                (booking.source === "web" ? "Unknown" : "—")
              }
            />
            <Row label="Campaign" value={booking.utm_campaign} />
            <Row
              label="UTM"
              value={
                [booking.utm_source, booking.utm_medium, booking.utm_term]
                  .filter(Boolean)
                  .join(" / ") || null
              }
            />
            <Row label="Landing" value={booking.landing_path} />
            <Row
              label="Source"
              value={referrerSourceLabel(
                booking.referrer_host,
                booking.utm_source
              )}
            />
            <Row label="Referrer" value={isInfrastructureReferrerHost(booking.referrer_host) ? null : booking.referrer_host} />
            <Row label="Visitor IP" value={booking.visitor_ip} />
            <Row
              label="Visitor session"
              value={booking.analytics_session_id ? "Open replay" : null}
              href={
                booking.analytics_session_id
                  ? `/admin/heatmap/sessions/${booking.analytics_session_id}`
                  : undefined
              }
            />
            <Row
              label="Google Ads click"
              value={
                booking.gclid
                  ? `Yes (${booking.gclid.slice(0, 12)}…)`
                  : booking.acquisition_channel
                    ? "No"
                    : null
              }
            />
          </CardContent>
        </Card>

        <StatusCard booking={booking} />
        <RescheduleCard booking={booking} />
        <NotesCard booking={booking} />
        <PaymentCard booking={booking} />
        <BookingGiftCardPanel
          bookingId={booking.id}
          bookingStatus={booking.status}
          applied={
            giftCards.applied
              ? {
                  code: giftCards.applied.card?.code ?? "Deleted card",
                  kind: giftCards.applied.card?.kind ?? null,
                  amountOre: giftCards.applied.amount_ore,
                  status: giftCards.applied.status,
                }
              : null
          }
          issued={giftCards.issued.map((card) => ({
            id: card.id,
            code: card.code,
            kind: card.kind,
            status: card.status,
            value_ore: card.value_ore,
            owner_email: card.owner_email,
            recipient_name: card.recipient_name,
            email_sent_at: card.email_sent_at,
            email_error: card.email_error,
          }))}
        />
        <CancelCard booking={booking} />
        <DeleteBookingCard booking={booking} />
      </div>

      {payments.length > 0 && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="text-sm">Payment history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 last:border-0"
              >
                <span className="text-muted-foreground">
                  {formatTimestamp(payment.created_at)} ·{" "}
                  {paymentMethodLabel(payment.method)} · {payment.status}
                </span>
                <span className="font-medium tabular-nums">
                  {formatOre(payment.amount_ore)}
                </span>
              </div>
            ))}

          </CardContent>
        </Card>
      )}
    </AdminShell>
  );
}

function Row({
  label,
  value,
  href,
}: {
  label: string;
  value: string | null;
  href?: string;
}) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="break-all text-right text-primary hover:underline"
        >
          {value?.trim() || href}
        </a>
      ) : (
        <span className="text-right">{value?.trim() || "—"}</span>
      )}
    </div>
  );
}
