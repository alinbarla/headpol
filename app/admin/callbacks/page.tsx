import Link from "next/link";
import { BriefcaseBusinessIcon, MailIcon, PhoneCallIcon, PhoneIcon, PlusIcon } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { STATUS_LABEL, phoneHref, whenLabelEn, type CallbackStatus } from "@/lib/callbacks/shared";
import { listCallbacks, type CallbackFilter, type CallbackRow } from "@/lib/callbacks/store";
import { formatTimestamp } from "@/lib/time";
import { AdminShell } from "@/components/admin/AdminShell";
import { AutoRefresh } from "@/components/admin/chat/AutoRefresh";
import { CallbackNoteForm, CallbackStatusButtons } from "@/components/admin/callbacks/CallbackActions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const FILTERS: Array<{ id: CallbackFilter; label: string }> = [
  { id: "open", label: "To call" },
  { id: "new", label: "New" },
  { id: "no_answer", label: "No answer" },
  { id: "called", label: "Called" },
  { id: "booked", label: "Booked" },
  { id: "closed", label: "Closed" },
  { id: "business", label: "Business" },
  { id: "all", label: "All" },
];

const STATUS_STYLE: Record<CallbackStatus, string> = {
  new: "border-amber-500/40 bg-amber-500/10 text-amber-200",
  no_answer: "border-orange-500/40 bg-orange-500/10 text-orange-200",
  called: "border-sky-500/40 bg-sky-500/10 text-sky-200",
  booked: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
  closed: "border-border bg-secondary text-muted-foreground",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function sourceLabel(row: CallbackRow): string {
  if (row.source === "business") return "Business page (/foretag)";
  return row.source === "chat" ? "Chat menu" : "Website button";
}

function ago(at: string): string {
  const minutes = Math.round((Date.now() - new Date(at).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export default async function CallbacksPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const filterParam = one(params.filter);
  const filter: CallbackFilter = FILTERS.some((f) => f.id === filterParam) ? (filterParam as CallbackFilter) : "open";

  let rows: CallbackRow[] = [];
  let loadError: string | null = null;
  try {
    rows = await listCallbacks(filter);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load callbacks";
  }

  return (
    <AdminShell>
      <AutoRefresh seconds={60} />
      <div>
        <h1 className="text-2xl font-bold">Callbacks</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Visitors who pressed &ldquo;Ring mig upp&rdquo; on the website or in the chat menu, and companies that
          sent the fleet quote form on /foretag (marked Business). Call, then mark the result. Nobody was promised a
          time. Business requests were told they get one price for the whole fleet as a quote. Requests are deleted
          after 12 months.
        </p>
      </div>

      <div className="mt-5 mb-4 flex gap-1 overflow-x-auto">
        {FILTERS.map((f) => (
          <Link
            key={f.id}
            href={f.id === "open" ? "/callbacks" : `/callbacks?filter=${f.id}`}
            aria-current={f.id === filter ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-xs",
              f.id === filter ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {loadError ? <p className="text-sm text-destructive">{loadError}</p> : null}
      {!loadError && rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          <PhoneCallIcon className="mx-auto mb-2 size-6" />
          {filter === "open"
            ? "Nobody is waiting for a call."
            : filter === "business"
              ? "No business requests yet."
              : "No callbacks here."}
        </div>
      ) : null}

      <ul className="max-w-3xl space-y-3">
        {rows.map((row) => {
          const business = row.source === "business";
          return (
          <li
            key={row.id}
            className={cn(
              "rounded-xl border p-4",
              row.status === "new" ? "border-amber-500/30 bg-amber-500/5" : "border-border"
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                {business ? (
                  <p className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-xs font-medium text-violet-200">
                      <BriefcaseBusinessIcon className="size-3.5" />
                      Business
                    </span>
                    <span className="font-semibold break-words">{row.company || "Company not given"}</span>
                  </p>
                ) : null}
                <p className={business ? "text-sm text-muted-foreground" : "font-semibold"}>
                  {row.name || "No name given"}
                </p>
                <a
                  href={phoneHref(row.phone)}
                  className="mt-1 inline-flex items-center gap-1.5 text-lg font-semibold text-primary hover:underline"
                >
                  <PhoneIcon className="size-4" />
                  {row.phone}
                </a>
              </div>
              <div className="text-right">
                <span className={cn("rounded-full border px-2 py-0.5 text-xs", STATUS_STYLE[row.status])}>
                  {STATUS_LABEL[row.status]}
                </span>
                <p className="mt-1 text-xs text-muted-foreground" title={formatTimestamp(row.created_at)}>
                  {ago(row.created_at)}
                </p>
              </div>
            </div>

            <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-[7rem_minmax(0,1fr)]">
              {business ? (
                <>
                  <dt className="text-muted-foreground">Fleet</dt>
                  <dd>
                    {typeof row.fleet_size === "number"
                      ? `${row.fleet_size} ${row.fleet_size === 1 ? "car" : "cars"}`
                      : "—"}
                  </dd>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-all">
                    {row.email ? (
                      <a
                        href={`mailto:${row.email}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <MailIcon className="size-3.5" />
                        {row.email}
                      </a>
                    ) : (
                      "—"
                    )}
                  </dd>
                  {row.message ? (
                    <>
                      <dt className="text-muted-foreground">Message</dt>
                      <dd className="whitespace-pre-wrap break-words">{row.message}</dd>
                    </>
                  ) : null}
                </>
              ) : (
                <>
                  <dt className="text-muted-foreground">When</dt>
                  <dd>{whenLabelEn(row.preferred_time)}</dd>
                </>
              )}
              {row.topic ? (
                <>
                  <dt className="text-muted-foreground">About</dt>
                  <dd className="break-words">{row.topic}</dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">From</dt>
              <dd>
                {sourceLabel(row)}
                {row.page ? <span className="text-muted-foreground"> · {row.page}</span> : null}
              </dd>
              <dt className="text-muted-foreground">Received</dt>
              <dd>{formatTimestamp(row.created_at)}</dd>
              {row.handled_at && row.status !== "new" ? (
                <>
                  <dt className="text-muted-foreground">Updated</dt>
                  <dd>{formatTimestamp(row.handled_at)}</dd>
                </>
              ) : null}
            </dl>

            <div className="mt-3">
              <CallbackNoteForm id={row.id} note={row.note} />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <CallbackStatusButtons id={row.id} status={row.status} />
              <Link
                href={`/bookings/new?callback=${row.id}`}
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                <PlusIcon className="size-4" />
                New booking
              </Link>
            </div>
          </li>
          );
        })}
      </ul>
    </AdminShell>
  );
}
