"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin/actions";
import { dismissDroppedVisitorsAction } from "@/app/admin/mail-list/actions";
import { CsvDownloadButton } from "@/components/admin/CsvDownloadButton";
import { FollowupDialog } from "@/components/admin/leads/FollowupDialog";
import { ActionToast, SubmitButton } from "@/components/admin/SubmitButton";
import { Button } from "@/components/shadcn/button";
import type { LeadRow } from "@/lib/leads/data";
import { formatTimestamp } from "@/lib/time";

const initial: ActionState = { ok: true };

function FollowupCell({
  lead,
  followupReady,
  onOpen,
}: {
  lead: LeadRow;
  followupReady: boolean;
  onOpen: (id: string) => void;
}) {
  if (!followupReady) {
    return <span className="text-xs text-muted-foreground">Not available yet</span>;
  }
  const sent = lead.followup_sent_at;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {sent && (
        <span className="text-xs text-muted-foreground">
          Followed up {formatTimestamp(sent)}
        </span>
      )}
      <Button
        type="button"
        size="sm"
        variant={sent ? "ghost" : "outline"}
        onClick={() => onOpen(lead.id)}
      >
        {sent ? "Send again" : "Send follow-up"}
      </Button>
    </div>
  );
}

/**
 * Leads list with remove / copy / CSV (as before) plus one owner-sent
 * follow-up per lead. Cards on phones, a table from md up, so nothing
 * scrolls sideways on an iPhone.
 */
export function LeadsTable({
  leads,
  siteUrl,
  followupReady,
}: {
  leads: LeadRow[];
  siteUrl: string;
  followupReady: boolean;
}) {
  const [state, formAction] = useActionState(dismissDroppedVisitorsAction, initial);
  const [selected, setSelected] = useState<string[]>([]);
  const [followupId, setFollowupId] = useState<string | null>(null);

  if (leads.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No dropped visitors right now. People who type an email in the booking
        form without creating a booking will show up here automatically.
      </p>
    );
  }

  const visibleIds = leads.map((lead) => lead.id);
  const allSelected = visibleIds.every((id) => selected.includes(id));
  const emails = leads.map((lead) => lead.email).join("\n");
  const followupLead = followupId ? leads.find((lead) => lead.id === followupId) : undefined;

  function toggle(id: string, on: boolean) {
    setSelected((current) =>
      on ? [...new Set([...current, id])] : current.filter((item) => item !== id)
    );
  }

  return (
    <div className="min-w-0">
      {/* The dismiss form wraps only the toolbar: the follow-up dialog has its
          own form, and React submit events bubble through portals. */}
      <form
        action={formAction}
        onSubmit={(event) => {
          if (selected.length === 0) {
            event.preventDefault();
            return;
          }
          if (!window.confirm("Remove the selected leads from the mail list?")) {
            event.preventDefault();
          }
        }}
      >
        <ActionToast state={state} />
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {selected.map((id) => (
            <input key={id} type="hidden" name="ids" value={id} />
          ))}
          <SubmitButton
            variant="destructive"
            size="sm"
            disabled={selected.length === 0}
            pendingLabel="Removing…"
          >
            Remove from list
            {selected.length > 0 ? ` (${selected.length})` : ""}
          </SubmitButton>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelected(allSelected ? [] : visibleIds)}
          >
            {allSelected ? "Clear selection" : "Select all"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void navigator.clipboard.writeText(emails);
            }}
          >
            Copy emails
          </Button>
          <CsvDownloadButton
            filename="mail-list.csv"
            rows={leads.map((lead) => ({
              email: lead.email,
              name: lead.name,
              phone: lead.phone,
              address: lead.address,
              postal_code: lead.postal_code,
              last_seen_at: lead.last_seen_at,
              page: lead.page,
              session_id: lead.session_id,
              followup_sent_at: lead.followup_sent_at,
            }))}
          />
        </div>
      </form>

      {/* Phones: stacked cards. */}
      <ul className="divide-y divide-border md:hidden">
        {leads.map((lead) => (
          <li key={lead.id} className="flex gap-3 py-3">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0"
              checked={selected.includes(lead.id)}
              onChange={(event) => toggle(lead.id, event.target.checked)}
              aria-label={`Select ${lead.email}`}
            />
            <div className="min-w-0 flex-1 space-y-1 text-sm">
              <a href={`mailto:${lead.email}`} className="block break-all text-primary hover:underline">
                {lead.email}
              </a>
              {(lead.name || lead.phone) && (
                <p className="break-words">
                  {lead.name}
                  {lead.name && lead.phone ? " · " : ""}
                  {lead.phone && (
                    <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="font-mono text-xs text-primary">
                      {lead.phone}
                    </a>
                  )}
                </p>
              )}
              {(lead.address || lead.postal_code) && (
                <p className="break-words text-muted-foreground">
                  {[lead.address, lead.postal_code].filter(Boolean).join(", ")}
                </p>
              )}
              <p className="break-words text-xs text-muted-foreground">
                {formatTimestamp(lead.last_seen_at)}
                {lead.page ? ` · ${lead.page}` : ""}
                {lead.session_id && (
                  <>
                    {" · "}
                    <Link
                      href={`/admin/heatmap/sessions/${lead.session_id}`}
                      className="text-primary hover:underline"
                    >
                      Replay
                    </Link>
                  </>
                )}
              </p>
              <div className="pt-1">
                <FollowupCell lead={lead} followupReady={followupReady} onOpen={setFollowupId} />
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* md and up: the table. */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-2 pr-3 font-medium">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(event) => setSelected(event.target.checked ? visibleIds : [])}
                  aria-label="Select all leads"
                />
              </th>
              <th className="py-2 pr-3 font-medium">Email</th>
              <th className="py-2 pr-3 font-medium">Name</th>
              <th className="py-2 pr-3 font-medium">Phone</th>
              <th className="py-2 pr-3 font-medium">Address</th>
              <th className="py-2 pr-3 font-medium">Last seen</th>
              <th className="py-2 pr-3 font-medium">Session</th>
              <th className="py-2 font-medium">Follow-up</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id} className="border-b border-border align-top last:border-0">
                <td className="py-2 pr-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(lead.id)}
                    onChange={(event) => toggle(lead.id, event.target.checked)}
                    aria-label={`Select ${lead.email}`}
                  />
                </td>
                <td className="py-2 pr-3">
                  <a href={`mailto:${lead.email}`} className="break-all text-primary hover:underline">
                    {lead.email}
                  </a>
                </td>
                <td className="py-2 pr-3">{lead.name ?? "—"}</td>
                <td className="py-2 pr-3 font-mono text-xs">{lead.phone ?? "—"}</td>
                <td className="py-2 pr-3">
                  {[lead.address, lead.postal_code].filter(Boolean).join(", ") || "—"}
                </td>
                <td className="py-2 pr-3 text-muted-foreground">
                  {formatTimestamp(lead.last_seen_at)}
                  {lead.page && <span className="block text-xs">{lead.page}</span>}
                </td>
                <td className="py-2 pr-3">
                  {lead.session_id ? (
                    <Link
                      href={`/admin/heatmap/sessions/${lead.session_id}`}
                      className="text-primary hover:underline"
                    >
                      Replay
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2">
                  <FollowupCell lead={lead} followupReady={followupReady} onOpen={setFollowupId} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {followupLead && (
        <FollowupDialog
          key={followupLead.id}
          lead={followupLead}
          siteUrl={siteUrl}
          onClose={() => setFollowupId(null)}
        />
      )}
    </div>
  );
}
