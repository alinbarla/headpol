/**
 * Browser helpers for gift card codes, shared by the booking form and the
 * /presentkort page. Pure apart from window/sessionStorage, which are only
 * touched inside the functions (call them after mount).
 *
 * A code is a bearer secret, so it is kept in sessionStorage (this tab only,
 * gone when the tab closes) and removed from the address bar once read.
 */

import { normalizeGiftCardCode } from "@/lib/giftcards/code";

/** sessionStorage key for a code the visitor brought (from #kod= / ?kod= or the code box). */
export const GIFT_CODE_STORAGE_KEY = "sp-giftcode";

/**
 * Formats what the visitor types as SP-XXXX-XXXX: upper case, letters and
 * digits only, dashes added. "abcd2345" → "SP-ABCD-2345".
 */
export function formatGiftCodeInput(value: string): string {
  const compact = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  if (!compact) return "";
  if (compact === "S") return "S";
  const prefixed = compact.startsWith("SP");
  const body = (prefixed ? compact.slice(2) : compact).slice(0, 8);
  if (!body) return "SP";
  return `SP-${body.slice(0, 4)}${body.length > 4 ? `-${body.slice(4)}` : ""}`;
}

export function readStoredGiftCode(): string | null {
  try {
    return normalizeGiftCardCode(window.sessionStorage.getItem(GIFT_CODE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function storeGiftCode(code: string): void {
  const normalized = normalizeGiftCardCode(code);
  if (!normalized) return;
  try {
    window.sessionStorage.setItem(GIFT_CODE_STORAGE_KEY, normalized);
  } catch {
    // Private mode or storage off: the code just isn't carried to the next page.
  }
}

export function clearStoredGiftCode(): void {
  try {
    window.sessionStorage.removeItem(GIFT_CODE_STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
}

/**
 * Reads the code from the link on a card: `#kod=CODE` (the QR code and the
 * email button; a fragment is never sent to the server, so it stays out of
 * server logs and the site's own attribution, which records path + query) or the
 * older `?kod=CODE`. Keeps a valid code in sessionStorage and removes it from
 * the address bar (so it isn't shared or bookmarked). Only a fragment that is
 * a code link is removed, so `#booking` and other anchors stay. Falls back to
 * a code stored earlier in this tab.
 */
export function takeGiftCodeFromUrl(): string | null {
  try {
    const url = new URL(window.location.href);
    const fromQuery = url.searchParams.get("kod");
    const hashParams = url.hash.startsWith("#kod=") ? new URLSearchParams(url.hash.slice(1)) : null;
    const fromHash = hashParams?.get("kod") ?? null;
    if (fromQuery !== null || hashParams) {
      url.searchParams.delete("kod");
      const hash = hashParams ? "" : url.hash;
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${hash}`);
      const code = normalizeGiftCardCode(fromHash) ?? normalizeGiftCardCode(fromQuery);
      if (code) {
        storeGiftCode(code);
        return code;
      }
    }
  } catch {
    // Fall through to storage.
  }
  return readStoredGiftCode();
}

export type GiftCheckResult = {
  ok: boolean;
  /** What the code takes off the service asked about (öre). */
  discountOre: number;
  /** What it takes off each service (öre), so a service change needs no new check. */
  discounts: Record<string, number>;
  message: string;
};

const NETWORK_MESSAGE = "Ingen anslutning. Försök igen.";

/** Asks the server whether the code takes money off the service. Never throws. */
export async function checkGiftCode(
  code: string,
  serviceId: string,
  website = ""
): Promise<GiftCheckResult> {
  try {
    const response = await fetch("/api/giftcards/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, serviceId, website }),
    });
    const data = (await response.json().catch(() => null)) as
      | (Partial<Omit<GiftCheckResult, "discounts">> & { discounts?: unknown })
      | null;
    if (!data || typeof data.message !== "string") {
      return { ok: false, discountOre: 0, discounts: {}, message: NETWORK_MESSAGE };
    }
    const discounts: Record<string, number> = {};
    if (data.discounts && typeof data.discounts === "object") {
      for (const [id, value] of Object.entries(data.discounts as Record<string, unknown>)) {
        discounts[id] = Math.max(0, Math.round(Number(value) || 0));
      }
    }
    return {
      ok: data.ok === true && response.ok,
      discountOre: Math.max(0, Math.round(Number(data.discountOre) || 0)),
      discounts,
      message: data.message,
    };
  } catch {
    return { ok: false, discountOre: 0, discounts: {}, message: NETWORK_MESSAGE };
  }
}
