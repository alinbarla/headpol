import Link from "next/link";
import { AlertTriangleIcon, MessageCircleIcon, PhoneCallIcon, PhoneIcon, PlusIcon } from "lucide-react";
import { listChats } from "@/lib/chat/store";
import { listCallbacks } from "@/lib/callbacks/store";
import { phoneHref, whenLabelEn } from "@/lib/callbacks/shared";
import { requireAdmin } from "@/lib/admin/auth";
import { getDashboardData } from "@/lib/admin/data";
import { getAcquisitionFunnel } from "@/lib/admin/funnel";
import { getBookingSteps } from "@/lib/admin/bookingSteps";
import { engagementStrength } from "@/lib/admin/recordsRows";
import { ADMIN_LOCALE } from "@/lib/admin/labels";
import { listRecentDroppedVisitors } from "@/lib/analytics/droppedVisitors";
import { listRecentSessions } from "@/lib/analytics/store";
import { formatOre } from "@/lib/booking";
import { describeLocation } from "@/lib/geo";
import { formatDateKey, formatTimestamp } from "@/lib/time";
import { AcquisitionFunnelCard } from "@/components/admin/AcquisitionFunnelCard";
import { BookingStepsCard } from "@/components/admin/BookingStepsCard";
import { AdminShell } from "@/components/admin/AdminShell";
import { BookingCard } from "@/components/admin/BookingCard";
import { CsvDownloadButton } from "@/components/admin/CsvDownloadButton";
import { DashboardInsights } from "@/components/admin/DashboardInsights";
import { Button } from "@/components/shadcn/button";
import { StatsBento } from "@/components/ui/stats-bento";

export const dynamic = "force-dynamic";

/** How far back the Today page lists people who left the booking form. */
const UNFINISHED_DAYS = 14;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Outside the component: the React compiler lint treats Date.now() in render as impure. */
function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export default async function AdminTodayPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const insightRaw = Array.isArray(params.insight) ? params.insight[0] : params.insight;
  const insightDays: 7 | 30 = insightRaw === "7" ? 7 : 30;
  const data = await getDashboardData();
  const [funnel, bookingSteps] = await Promise.all([
    getAcquisitionFunnel(insightDays),
    getBookingSteps(insightDays),
  ]);
  const insightSessions = await listRecentSessions({
    fromIso: daysAgoIso(insightDays),
    device: "all",
    limit: 400,
  }).catch(() => []);
  // Same source as the Mail list; converted leads are pruned on read.
  const unfinished = await listRecentDroppedVisitors(UNFINISHED_DAYS).catch(
    (error) => {
      console.error("[today] unfinished bookings failed", error);
      return [];
    }
  );
  // Website chats waiting for an answer come first: a visitor is on the page now.
  const chatsWaiting = (await listChats("open", 20).catch(() => [])).filter(
    (chat) => chat.status === "waiting" || chat.unread
  );
  // "Ring mig upp" requests still to call (New, then No answer; oldest first).
  const callbacksOpen = await listCallbacks("open", 50).catch(() => []);
  const sessions = funnel.totals.sessions;
  const paidCount = funnel.totals.paidCount;
  const paidRate =
    sessions > 0 ? Math.round((paidCount / sessions) * 100) : null;
  const channelBars = (() => {
    const values = funnel.byChannel.map((row) => row.sessions);
    const max = Math.max(1, ...values);
    const bars = values.map((value) => Math.round((value / max) * 100));
    return bars.slice(0, 12);
  })();
  const topChannel = funnel.byChannel[0];

  return (
    <AdminShell>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Today</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDateKey(data.today, ADMIN_LOCALE)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CsvDownloadButton
            filename="today-bookings.csv"
            rows={[...data.todayBookings, ...data.tomorrowBookings, ...data.needsAttention].map(
              (booking) => ({
                id: booking.id,
                date: booking.booking_date,
                time: booking.booking_time,
                status: booking.status,
                payment: booking.payment_status,
                name: booking.customer_name,
                email: booking.customer_email,
                phone: booking.customer_phone,
                address: booking.customer_address,
                price_ore: booking.price_ore,
                discount_ore: booking.discount_ore ?? 0,
                source: booking.source,
              })
            )}
            label="Download CSV"
          />
          <Button asChild size="sm">
            <Link href="/admin/bookings/new">
              <PlusIcon className="size-4" />
              New booking
            </Link>
          </Button>
        </div>
      </div>

      {chatsWaiting.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-amber-300">
            <MessageCircleIcon className="size-4" />
            Chats waiting for you
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Visitors who asked for you in the website chat. Answer fast: they
            may still be on the page.
          </p>
          <ul className="mt-3 space-y-2">
            {chatsWaiting.slice(0, 5).map((chat) => (
              <li key={chat.id}>
                <Link
                  href={`/chats?id=${chat.id}`}
                  className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2.5 hover:bg-amber-500/10"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {chat.visitor?.name || chat.visitor?.phone || "Website visitor"}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {chat.summary || chat.last?.text || ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-amber-300">Answer</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {callbacksOpen.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-amber-300">
            <PhoneCallIcon className="size-4" />
            Call back · {callbacksOpen.length}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Visitors who pressed &ldquo;Ring mig upp&rdquo;. Call, then mark the result on{" "}
            <Link href="/callbacks" className="underline">
              Callbacks
            </Link>
            .
          </p>
          <ul className="mt-3 space-y-2">
            {callbacksOpen.slice(0, 5).map((callback) => (
              <li
                key={callback.id}
                className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {callback.name || callback.phone}
                    {callback.status === "no_answer" ? (
                      <span className="ml-2 text-xs font-normal text-orange-200">No answer last time</span>
                    ) : null}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {callback.source === "business"
                      ? `Business: ${callback.company ?? "?"}${callback.fleet_size ? ` · ${callback.fleet_size} cars` : ""}`
                      : whenLabelEn(callback.preferred_time)}
                    {callback.topic ? ` · ${callback.topic}` : ""}
                    {` · ${formatTimestamp(callback.created_at)}`}
                  </span>
                </span>
                <a
                  href={phoneHref(callback.phone)}
                  className="shrink-0 text-sm font-semibold text-amber-300 hover:underline"
                >
                  Call {callback.phone}
                </a>
              </li>
            ))}
          </ul>
          {callbacksOpen.length > 5 ? (
            <Link href="/callbacks" className="mt-2 inline-block text-xs text-muted-foreground underline">
              All {callbacksOpen.length} on Callbacks
            </Link>
          ) : null}
        </section>
      )}

      {data.needsAttention.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-amber-300">
            <AlertTriangleIcon className="size-4" />
            Needs attention
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Bookings still unconfirmed even though the date has passed.
          </p>
          <div className="mt-3 space-y-3">
            {data.needsAttention.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        </section>
      )}

      {unfinished.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-amber-300">
            <PhoneIcon className="size-4" />
            Unfinished bookings
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Typed their details in the booking form in the last {UNFINISHED_DAYS}{" "}
            days but never booked. Call while the need is fresh, then dismiss
            them on the{" "}
            <Link href="/admin/mail-list" className="underline">
              Leads
            </Link>
            .
          </p>
          <ul className="mt-3 space-y-3">
            {unfinished.map((lead) => (
              <li key={lead.id} className="rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">{lead.name || lead.email}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatTimestamp(lead.last_seen_at)}
                    {lead.page ? ` · ${lead.page}` : ""}
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {lead.phone ? (
                    <a
                      href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}
                      className="text-primary hover:underline"
                    >
                      {lead.phone}
                    </a>
                  ) : null}
                  <a href={`mailto:${lead.email}`} className="text-primary hover:underline">
                    {lead.email}
                  </a>
                  {lead.address ? (
                    <span className="text-muted-foreground">{lead.address}</span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DaySection
        title="Today's jobs"
        emptyLabel="No bookings today."
        bookings={data.todayBookings}
      />

      <DaySection
        title={`Tomorrow · ${formatDateKey(data.tomorrow, ADMIN_LOCALE)}`}
        emptyLabel="No bookings tomorrow."
        bookings={data.tomorrowBookings}
      />

      <h2 className="mt-12 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        Numbers
      </h2>
      <div className="mt-3 space-y-4">
        <StatsBento
          primary={{
            eyebrow: "Paid this month",
            value: formatOre(data.monthRevenueOre),
            description: topChannel
              ? `${funnel.totals.sessions.toLocaleString()} sessions in ${funnel.days}d · top channel ${topChannel.label}`
              : `Last ${funnel.days} days of traffic and paid bookings.`,
            href: "/admin/payments",
          }}
          growth={{
            label: "Paid this week",
            value: formatOre(data.weekRevenueOre),
            bars: channelBars,
            href: "/admin/visitors",
          }}
          spotlight={{
            value: String(data.todayBookings.length),
            label: data.todayBookings.length === 1 ? "Job today" : "Jobs today",
            href: "/admin/bookings",
          }}
          highlight={{
            value:
              paidRate != null
                ? `${paidRate}%`
                : data.needsAttention.length > 0
                  ? String(data.needsAttention.length)
                  : "—",
            label:
              paidRate != null
                ? `Paid / session · ${funnel.days}d`
                : data.needsAttention.length > 0
                  ? "Needs attention"
                  : "Tomorrow " + String(data.tomorrowBookings.length),
            href:
              paidRate != null
                ? "/admin/visitors"
                : data.needsAttention.length > 0
                  ? "/admin/bookings?status=pending"
                  : "/admin/calendar",
          }}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-md">
          <div className="rounded-xl border border-border bg-card p-3">
            <p className="text-xs text-muted-foreground">Tomorrow</p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {data.tomorrowBookings.length}
            </p>
          </div>
        </div>
      </div>

      <DashboardInsights
        days={insightDays}
        funnel={funnel}
        devices={insightSessions.reduce(
          (acc, session) => {
            acc[session.device] += 1;
            return acc;
          },
          { mobile: 0, tablet: 0, desktop: 0 }
        )}
        quality={insightSessions.reduce(
          (acc, session) => {
            const strength = engagementStrength(
              session.event_count,
              Number(session.max_scroll_pct)
            );
            if (strength === "strong") acc.deep += 1;
            else if (strength === "weak") acc.active += 1;
            else if (strength === "veryweak") acc.light += 1;
            else acc.beacon += 1;
            return acc;
          },
          { deep: 0, active: 0, light: 0, beacon: 0 }
        )}
        people={insightSessions
          .filter(
            (session, index, all) =>
              all.findIndex((row) => row.visitor_id === session.visitor_id) ===
              index
          )
          .slice(0, 4)
          .map((session) => ({
            id: session.visitor_id,
            name: describeLocation(session) ?? session.device,
          }))}
        uniqueVisitors={
          new Set(insightSessions.map((session) => session.visitor_id)).size
        }
      />

      <div className="mt-6">
        <AcquisitionFunnelCard data={funnel} />
      </div>

      <div className="mt-6">
        <BookingStepsCard data={bookingSteps} />
      </div>

    </AdminShell>
  );
}

function DaySection({
  title,
  emptyLabel,
  bookings,
}: {
  title: string;
  emptyLabel: string;
  bookings: Awaited<ReturnType<typeof getDashboardData>>["todayBookings"];
}) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h2>
      {bookings.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
        </div>
      )}
    </section>
  );
}

