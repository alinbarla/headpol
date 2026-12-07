import { requireAdmin } from "@/lib/admin/auth";
import { listLeads, type LeadRow } from "@/lib/leads/data";
import { SITE_URL } from "@/lib/seo";
import { AdminShell } from "@/components/admin/AdminShell";
import { LeadsTable } from "@/components/admin/leads/LeadsTable";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";

export const dynamic = "force-dynamic";

export default async function MailListPage() {
  await requireAdmin();

  let leads: LeadRow[] = [];
  let followupReady = false;
  let loadError: string | null = null;
  try {
    ({ leads, followupReady } = await listLeads());
  } catch (error) {
    loadError =
      error instanceof Error ? error.message : "Could not load the mail list";
  }

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold">Leads</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Visitors who typed an email in the booking form and have no matching
        booking. Only visitors who ticked Analys in the cookie banner are
        recorded; leads are deleted a year after they were last seen.
      </p>
      <p className="mt-2 text-sm">
        These leads typed their email under analytics consent, not marketing
        consent, so one personal follow-up about their unfinished booking is
        the limit.
      </p>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-sm">
            Dropped visitors{leads.length > 0 ? ` (${leads.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadError ? (
            <p className="text-sm text-destructive">{loadError}</p>
          ) : (
            <>
              {!followupReady && leads.length > 0 && (
                <p className="mb-3 text-sm text-muted-foreground">
                  Follow-ups switch on once the database update for sales
                  tools has run.
                </p>
              )}
              <LeadsTable leads={leads} siteUrl={SITE_URL} followupReady={followupReady} />
            </>
          )}
        </CardContent>
      </Card>
    </AdminShell>
  );
}
