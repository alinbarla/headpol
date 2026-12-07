"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

/**
 * This device's web push state for the admin: is push possible here, is this
 * device signed up, how many devices are signed up in total. Shared by the
 * Settings card and the banner on every admin page.
 *
 * iPhone: Apple only allows web push for a site added to the Home Screen and
 * opened from that icon (iOS 16.4+), so Safari in a tab reports "install".
 */
export type PushSupport = "checking" | "ok" | "install" | "unsupported";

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

export function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function usePush({ countDevices = true }: { countDevices?: boolean } = {}) {
  const [support, setSupport] = useState<PushSupport>("checking");
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "n/a">("n/a");
  const [devices, setDevices] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const hasApis = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      let next: PushSupport = hasApis ? "ok" : isIos() && !standalone ? "install" : "unsupported";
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
      if (countDevices) {
        try {
          const res = await fetch("/api/admin/push", { cache: "no-store" });
          if (res.ok) count = ((await res.json()) as { devices: number }).devices;
        } catch {
          // Shown as unknown.
        }
      }
      if (!cancelled) {
        setSupport(next);
        setSubscribed(isSubscribed);
        setPermission("Notification" in window ? Notification.permission : "n/a");
        setDevices(count);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [countDevices]);

  /** Must run from a tap: iPhone only shows the permission question then. */
  const enable = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    try {
      const asked = await Notification.requestPermission();
      setPermission(asked);
      if (asked !== "granted") {
        toast.error(
          isIos()
            ? "Notifications are off for SP Admin. Turn them on in iPhone Settings → Notifications → SP Admin."
            : "Notifications are blocked for this site in the browser settings."
        );
        return false;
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
      // A test right away, so the owner sees it works on this phone.
      await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      }).catch(() => null);
      toast.success("Notifications are on for this device. A test is on its way.");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not turn on notifications");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const res = await fetch("/api/admin/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "unsubscribe", endpoint: sub.endpoint }),
        });
        setDevices(((await res.json()) as { devices?: number }).devices ?? null);
        await sub.unsubscribe();
      }
      setSubscribed(false);
      toast.success("Notifications are off for this device");
    } catch {
      toast.error("Could not turn off notifications");
    } finally {
      setBusy(false);
    }
  }, []);

  const test = useCallback(async () => {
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
  }, []);

  return { support, subscribed, permission, devices, busy, enable, disable, test };
}
