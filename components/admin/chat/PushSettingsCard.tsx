"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";

type Support = "checking" | "ok" | "install" | "unsupported";

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing?.active?.scriptURL.endsWith("/admin-sw.js")) return existing;
  await navigator.serviceWorker.register("/admin-sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

/**
 * Phone/desktop notifications for new chats and web bookings. On iPhone the
 * admin has to be added to the home screen first (Apple only allows web push
 * for installed apps).
 */
export function PushSettingsCard() {
  const [support, setSupport] = useState<Support>("checking");
  const [subscribed, setSubscribed] = useState(false);
  const [devices, setDevices] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const hasApis = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches;
      let next: Support = hasApis ? "ok" : ios && !standalone ? "install" : "unsupported";
      let isSubscribed = false;
      if (next === "ok") {
        try {
          const reg = await navigator.serviceWorker.getRegistration("/");
          isSubscribed = Boolean(await reg?.pushManager.getSubscription());
        } catch {
          next = "unsupported";
        }
      }
      let count: number | null = null;
      try {
        const res = await fetch("/api/admin/push", { cache: "no-store" });
        if (res.ok) count = ((await res.json()) as { devices: number }).devices;
      } catch {
        // Shown as unknown.
      }
      if (!cancelled) {
        setSupport(next);
        setSubscribed(isSubscribed);
        setDevices(count);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notifications are blocked for this site in the browser settings.");
        return;
      }
      const keyRes = await fetch("/api/admin/push", { cache: "no-store" });
      if (!keyRes.ok) throw new Error("Could not load the push key");
      const { publicKey } = (await keyRes.json()) as { publicKey: string };
      const reg = await registration();
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) }));
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "subscribe", subscription: sub.toJSON() }),
      });
      const data = (await res.json().catch(() => ({}))) as { devices?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save this device");
      setSubscribed(true);
      setDevices(data.devices ?? null);
      toast.success("Notifications are on for this device");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not turn on notifications");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/admin/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "unsubscribe", endpoint: sub.endpoint }),
        }).then(async (res) => setDevices(((await res.json()) as { devices?: number }).devices ?? null));
        await sub.unsubscribe();
      }
      setSubscribed(false);
      toast.success("Notifications are off for this device");
    } catch {
      toast.error("Could not turn off notifications");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      });
      const data = (await res.json()) as { sent?: number };
      if (data.sent) toast.success(`Test sent to ${data.sent} device${data.sent === 1 ? "" : "s"}`);
      else toast.error("No device accepted the test. Turn notifications on again.");
    } finally {
      setBusy(false);
    }
  };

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
              <Button size="sm" disabled={busy} onClick={enable}>
                Turn on notifications on this device
              </Button>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
