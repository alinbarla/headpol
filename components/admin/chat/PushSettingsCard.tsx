"use client";

import { Button } from "@/components/shadcn/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { usePush } from "@/components/admin/chat/usePush";

/**
 * Phone/desktop notifications for new chats and web bookings. On iPhone the
 * admin has to be added to the home screen first (Apple only allows web push
 * for installed apps).
 */
export function PushSettingsCard() {
  const { support, subscribed, devices, busy, enable, disable, test } = usePush();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Phone notifications</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Get a push on this device when a chat needs you or a booking comes in
          from the website. Turn it on once on each phone or computer you use.
        </p>
        {support === "install" ? (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">
            On iPhone: tap Share → Add to Home Screen, open the admin from the
            new icon, then come back here and turn notifications on.
          </p>
        ) : null}
        {support === "unsupported" ? (
          <p className="text-xs text-muted-foreground">This browser can&apos;t receive web push notifications.</p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Devices with notifications on: {devices ?? "—"}
        </p>
        {support === "ok" ? (
          <div className="flex flex-wrap gap-2">
            {subscribed ? (
              <>
                <Button size="sm" variant="secondary" disabled={busy} onClick={test}>
                  Send a test
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={disable}>
                  Turn off on this device
                </Button>
              </>
            ) : (
              <Button size="sm" disabled={busy} onClick={() => void enable()}>
                Turn on notifications on this device
              </Button>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
