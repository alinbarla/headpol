import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { deleteExpiredDroppedVisitors } from "@/lib/analytics/droppedVisitors";
import { getAnalyticsSettings } from "@/lib/analytics/settings";
import { deleteExpiredAnalytics } from "@/lib/analytics/store";
import { refreshPlaceReviews } from "@/lib/places/reviews";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Daily Hobby cron: refresh Google reviews and purge expired analytics
 * sessions (Visitors / heatmap) past the configured retention.
 *
 * Scheduled at 08:00 UTC because Google resets the per-day Places quota at
 * midnight Pacific (07:00 or 08:00 UTC), and Hobby fires anywhere in the
 * hour, so the refresh runs early in Google's day rather than at its end.
 */
async function handle(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();

  const settings = await getAnalyticsSettings();

  let deletedSessions = 0;
  let deletedLeads = 0;
  let retentionError: string | null = null;

  try {
    deletedSessions = await deleteExpiredAnalytics(settings.retentionDays);
    deletedLeads = await deleteExpiredDroppedVisitors();
  } catch (error) {
    retentionError =
      error instanceof Error ? error.message : "Retention failed";
    console.error("[cron] reviews retention failed", retentionError);
  }

  const reviews = await refreshPlaceReviews();

  if (retentionError) {
    return Response.json(
      {
        retentionDays: settings.retentionDays,
        deletedSessions,
        deletedLeads,
        error: retentionError,
        reviews,
      },
      { status: 500 }
    );
  }

  return Response.json({
    retentionDays: settings.retentionDays,
    deletedSessions,
    deletedLeads,
    reviews,
  });
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
