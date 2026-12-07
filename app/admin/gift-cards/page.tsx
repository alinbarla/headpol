import Link from "next/link";
import type { ReactNode } from "react";
import { GiftIcon, SearchIcon } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { formatOre, fromDbTime } from "@/lib/booking";
import {
  getGiftCardCounts,
  listGiftCards,
  type GiftCardListFilter,
  type GiftCardListItem,
} from "@/lib/giftcards/admin";
import { KIND_LABELS_EN, isExpired } from "@/lib/giftcards/rules";
import type { GiftCardKind } from "@/lib/giftcards/types";
import { formatTimestamp } from "@/lib/time";
import { AdminShell } from "@/components/admin/AdminShell";
import { CreateGiftCardForm } from "@/components/admin/giftcards/CreateGiftCardForm";
import { GiftCardActions } from "@/components/admin/giftcards/GiftCardActions";
import { Button } from "@/components/shadcn/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const STATUS_FILTERS: Array<{ id: NonNullable<GiftCardListFilter["status"]>; label: string }> = [
  { id: "all", label: "All" },
  { id: "requests", label: "Website requests" },
  { id: "pending", label: "Pending" },
  { id: "active", label: "Active" },
  { id: "used", label: "Used" },
  { id: "expired", label: "Expired" },
  { id: "cancelled", label: "Cancelled" },
];

const KIND_FILTERS: Array<{ id: GiftCardKind | "all"; label: string }> = [
  { id: "all", label: "All kinds" },
  { id: "paid", label: "Paid" },
  { id: "giveaway", label: "Giveaway" },
  { id: "reward", label: "Reward" },
];

const STATUS_TONE: Record<string, string> = {
  pending: "border-amber-500/40 bg-amber-500/10 text-amber-200",
  active: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
  used: "border-sky-500/40 bg-sky-500/10 text-sky-200",
  expired: "border-white/15 bg-white/5 text-muted-foreground",
  cancelled: "border-destructive/40 bg-destructive/10 text-red-200",
};

const REDEMPTION_LABELS: Record<string, string> = {
  reserved: "Reserved",
  redeemed: "Used",
  released: "Released",
};

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function displayStatus(card: GiftCardListItem): string {
  if (card.status === "active" && isExpired(card.expires_at)) return "expired";
  return card.status;
}

function dateOnly(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Stockholm",
  }).format(new Date(value));
}

export default async function GiftCardsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const statusParam = one(params.status);
  const status = STATUS_FILTERS.some((f) => f.id === statusParam)
    ? (statusParam as NonNullable<GiftCardListFilter["status"]>)
    : "all";
  const kindParam = one(params.kind);
  const kind = KIND_FILTERS.some((f) => f.id === kindParam) ? (kindParam as GiftCardKind | "all") : "all";
  const query = one(params.q)?.slice(0, 80) ?? "";

  let cards: GiftCardListItem[] = [];
  let loadError: string | null = null;
  try {
    cards = await listGiftCards({ status, kind, query });
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load gift cards";
  }
  const counts = await getGiftCardCounts().catch(() => null);

  const href = (next: { status?: string; kind?: string }) => {
    const search = new URLSearchParams();
    const s = next.status ?? status;
    const k = next.kind ?? kind;
    if (s !== "all") search.set("status", s);
    if (k !== "all") search.set("kind", k);
    if (query) search.set("q", query);
    const qs = search.toString();
    return `/gift-cards${qs ? `?${qs}` : ""}`;
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Gift cards</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Paid cards, the giveaway card every customer gets after a Completed job, and
            the thank-you card a giver gets when a friend uses theirs. Customers pay
            after the job, so a card is only spent when its job is Completed.
          </p>
        </div>
      </div>

      {counts ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat
            label="Website requests waiting"
            value={String(counts.pendingRequests)}
            href={counts.pendingRequests > 0 ? href({ status: "requests", kind: "all" }) : undefined}
          />
          <Stat label="Active cards" value={String(counts.active)} />
          <Stat label="Value still to be used" value={formatOre(counts.outstandingOre)} />
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="min-w-0" aria-label="Gift card list">
          <div className="flex gap-1 overflow-x-auto pb-1">
            {STATUS_FILTERS.map((filter) => (
              <Pill key={filter.id} href={href({ status: filter.id })} active={filter.id === status}>
                {filter.label}
              </Pill>
            ))}
          </div>
          <div className="mt-2 flex gap-1 overflow-x-auto pb-1">
            {KIND_FILTERS.map((filter) => (
              <Pill key={filter.id} href={href({ kind: filter.id })} active={filter.id === kind}>
                {filter.label}
              </Pill>
            ))}
          </div>

          <form method="get" action="/gift-cards" className="mt-3 flex gap-2">
            {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
            {kind !== "all" ? <input type="hidden" name="kind" value={kind} /> : null}
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                type="search"
                defaultValue={query}
                placeholder="Search code, email or name"
                className="pl-9"
                inputMode="search"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          {loadError ? <p className="mt-4 text-sm text-destructive">{loadError}</p> : null}
          {!loadError && cards.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              <GiftIcon className="mx-auto mb-2 size-6" />
              No gift cards here yet.
            </div>
          ) : null}

          <ul className="mt-4 space-y-3">
            {cards.map((card) => (
              <li key={card.id}>
                <GiftCardItem card={card} />
              </li>
            ))}
          </ul>
          {cards.length >= 100 ? (
            <p className="mt-3 text-xs text-muted-foreground">Showing the newest 100. Search or filter to find older cards.</p>
          ) : null}
        </section>

        <aside className="min-w-0">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Sell a gift card</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">
                For a card paid by Swish or cash. To sell one with a job, use
                &ldquo;Add gift card to this job&rdquo; on the booking instead, so it is
                paid with the job.
              </p>
              <CreateGiftCardForm />
            </CardContent>
          </Card>
        </aside>
      </div>
    </AdminShell>
  );
}

function GiftCardItem({ card }: { card: GiftCardListItem }) {
  const status = displayStatus(card);
  const partlyUsed = card.balance_ore < card.value_ore;
  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base font-semibold tracking-wide">{card.code}</span>
            <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
              {KIND_LABELS_EN[card.kind]}
            </span>
            <span className={cn("rounded-full border px-2 py-0.5 text-xs capitalize", STATUS_TONE[status])}>
              {status}
            </span>
            {card.created_by === "request" ? (
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-xs text-primary">
                Website request
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {[card.owner_name, card.owner_email, card.owner_phone].filter(Boolean).join(" · ") || "No buyer details"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold tabular-nums">{formatOre(card.value_ore)}</p>
          {partlyUsed ? (
            <p className="text-xs tabular-nums text-muted-foreground">{formatOre(card.balance_ore)} left</p>
          ) : null}
        </div>
      </div>

      <dl className="mt-3 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        <Meta label="Created" value={formatTimestamp(card.created_at)} />
        <Meta label="Valid until" value={card.expires_at ? dateOnly(card.expires_at) : "Set when issued"} />
        {card.recipient_name ? <Meta label="Recipient" value={card.recipient_name} /> : null}
        {card.source_booking_id ? (
          <Meta
            label={card.kind === "giveaway" ? "From job" : card.kind === "reward" ? "Earned on job" : "Paid with job"}
            value="Open booking"
            href={`/bookings/${card.source_booking_id}`}
          />
        ) : null}
        {card.parent ? <Meta label="Reward for" value={card.parent.code} /> : null}
        <Meta
          label="Email"
          value={
            card.email_sent_at
              ? `Sent ${formatTimestamp(card.email_sent_at)}`
              : card.status === "pending"
                ? "Sent when issued"
                : card.email_error
                  ? "Not sent"
                  : "—"
          }
        />
      </dl>

      {card.message ? (
        <p className="mt-2 whitespace-pre-line text-xs italic text-muted-foreground">&ldquo;{card.message}&rdquo;</p>
      ) : null}
      {card.note ? <p className="mt-1 text-xs text-muted-foreground">Note: {card.note}</p> : null}
      {card.email_error ? (
        <p className="mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-xs text-red-200">
          Email failed: {card.email_error}
        </p>
      ) : null}

      {card.redemptions.length > 0 || card.rewards.length > 0 ? (
        <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
          {card.redemptions.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {REDEMPTION_LABELS[row.status] ?? row.status} on{" "}
                {row.booking ? (
                  <Link href={`/bookings/${row.booking.id}`} className="text-primary hover:underline">
                    {row.booking.customer_name ?? "booking"} · {row.booking.booking_date}{" "}
                    {fromDbTime(row.booking.booking_time)}
                  </Link>
                ) : (
                  "a deleted booking"
                )}
              </span>
              <span className="tabular-nums">−{formatOre(row.amount_ore)}</span>
            </div>
          ))}
          {card.rewards.map((reward) => (
            <div key={reward.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Earned thank-you card <span className="font-mono text-foreground">{reward.code}</span> ({reward.status}
                {reward.email_sent_at ? ", emailed" : ""})
              </span>
              <span className="tabular-nums">{formatOre(reward.value_ore)}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-3">
        <GiftCardActions id={card.id} code={card.code} status={card.status} hasEmail={Boolean(card.owner_email)} />
      </div>
    </article>
  );
}

function Meta({ label, value, href }: { label: string; value: string; href?: string }) {
  return (
    <div className="flex justify-between gap-3 sm:justify-start">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right sm:text-left">
        {href ? (
          <Link href={href} className="text-primary hover:underline">
            {value}
          </Link>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function Pill({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "shrink-0 rounded-full px-3 py-1.5 text-xs",
        active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </Link>
  );
}

function Stat({ label, value, href }: { label: string; value: string; href?: string }) {
  const body = (
    <>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
    </>
  );
  return href ? (
    <Link href={href} className="rounded-xl border border-primary/40 bg-card p-3 hover:border-primary">
      {body}
    </Link>
  ) : (
    <div className="rounded-xl border border-border bg-card p-3">{body}</div>
  );
}
