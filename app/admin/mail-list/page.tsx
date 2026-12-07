import { requireAdmin } from "@/lib/admin/auth";
import { listDroppedVisitors } from "@/lib/analytics/droppedVisitors";
import { AdminShell } from "@/components/admin/AdminShell";
import { DroppedVisitorTable } from "@/components/admin/DroppedVisitorTable";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";

export const dynamic = "force-dynamic";

export default async function MailListPage() {
  await requireAdmin();

  let leads: Awaited<ReturnType<typeof listDroppedVisitors>> = [];
  let loadError: string | null = null;
  try {
    leads = await listDroppedVisitors();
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
            <DroppedVisitorTable leads={leads} />
          )}
        </CardContent>
      </Card>
    </AdminShell>
  );
}
