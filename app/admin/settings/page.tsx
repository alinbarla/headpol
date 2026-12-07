import { requireAdmin } from "@/lib/admin/auth";
import { listRecentAudit } from "@/lib/admin/data";
import { getAnalyticsSettings } from "@/lib/analytics/settings";
import { getBookingRules } from "@/lib/bookingRules";
import {
  getStoredPlaceReviewsSnapshot,
  isPlacesConfigured,
} from "@/lib/places/reviews";
import { formatTimestamp } from "@/lib/time";
import { AdminShell } from "@/components/admin/AdminShell";
import { GoogleReviewsSettingsCard } from "@/components/admin/GoogleReviewsSettingsCard";
import { HeatmapSettingsCard } from "@/components/admin/heatmap/HeatmapSettingsCard";
import { RulesForm } from "@/components/admin/RulesForm";
import { ChatSettingsCard } from "@/components/admin/chat/ChatSettingsCard";
import { PushSettingsCard } from "@/components/admin/chat/PushSettingsCard";
import { getChatSettings, isAiConfigured } from "@/lib/chat/settings";
import { monthSpendUsd } from "@/lib/chat/flow";
import { getGiftCardSettings } from "@/lib/giftcards/settings";
import { GiftCardSettingsCard } from "@/components/admin/giftcards/GiftCardSettingsCard";
import { SlotDealSettingsCard } from "@/components/admin/settings/SlotDealSettingsCard";
import { getSlotDealSettings } from "@/lib/slotDeals/settings";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdmin();

  const [
    rules,
    audit,
    analyticsSettings,
    reviewsSnapshot,
    chatSettings,
    chatSpend,
    giftCardSettings,
    slotDealSettings,
  ] = await Promise.all([
    getBookingRules(),
    listRecentAudit(40),
    getAnalyticsSettings(),
    getStoredPlaceReviewsSnapshot(),
    getChatSettings(),
    monthSpendUsd().catch(() => 0),
    getGiftCardSettings(),
    getSlotDealSettings(),
  ]);

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Opening hours and price apply to new bookings immediately, with no
        redeploy.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
        <div className="space-y-6">
          <RulesForm rules={rules} />

          <ChatSettingsCard settings={chatSettings} aiConfigured={isAiConfigured()} monthSpendUsd={chatSpend} />

          <PushSettingsCard />

          <GiftCardSettingsCard settings={giftCardSettings} />

          <SlotDealSettingsCard settings={slotDealSettings} />

          <HeatmapSettingsCard settings={analyticsSettings} />

          <GoogleReviewsSettingsCard snapshot={reviewsSnapshot} />

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Integrations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <StatusRow
                label="Email"
                ok={Boolean(process.env.GMAIL_APP_PASSWORD)}
                okLabel="Enabled"
                offLabel="GMAIL_APP_PASSWORD missing"
              />
              <StatusRow
                label="Cron"
                ok={Boolean(process.env.CRON_SECRET)}
                okLabel="Enabled"
                offLabel="CRON_SECRET missing"
              />
              <StatusRow
                label="Google Places"
                ok={isPlacesConfigured()}
                okLabel="Reviews API ready"
                offLabel="GOOGLE_PLACE_ID / GOOGLE_PLACES_API_KEY missing"
              />
              <StatusRow
                label="Reviews schedule"
                ok={Boolean(process.env.CRON_SECRET)}
                okLabel="Daily via Vercel cron (08:00–09:00 UTC)"
                offLabel="CRON_SECRET missing; /api/cron/reviews will refuse"
              />
              <StatusRow
                label="Heatmap"
                ok={analyticsSettings.enabled}
                okLabel="Heatmap and form text after Analys consent; visit counts for all"
                offLabel="Off — enable in the card above"
              />
              <StatusRow
                label="SEO schedule"
                ok={Boolean(process.env.CRON_SECRET)}
                okLabel="Route ready — schedule via Supabase pg_cron"
                offLabel="CRON_SECRET missing; /api/cron/seo will refuse"
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Activity log</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-xs text-muted-foreground">
              The PIN is shared, so the log shows what was done but not by
              whom.
            </p>
            {audit.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing logged yet.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {audit.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap justify-between gap-2 border-b border-border pb-1.5 last:border-0"
                  >
                    <span className="font-mono text-xs">{entry.action}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatTimestamp(entry.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}

function StatusRow({
  label,
  ok,
  okLabel,
  offLabel,
}: {
  label: string;
  ok: boolean;
  okLabel: string;
  offLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={
          ok
            ? "rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-200"
            : "rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-200"
        }
      >
        {ok ? okLabel : offLabel}
      </span>
    </div>
  );
}
