import "server-only";

/**
 * Request helpers shared by the callback routes (/api/callback and
 * /api/callback/business).
 */

export const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Same-origin only, like the chat endpoint. */
export function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    const self = request.headers.get("host");
    if (self && host === self) return true;
    const site = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null;
    return host === site || host === `www.${site}` || host === "stralkastarpolering.se" || host === "www.stralkastarpolering.se";
  } catch {
    return false;
  }
}

/** Only the path of the page the visitor was on, never a query string. */
export function cleanPage(value: string | undefined): string | null {
  if (!value || !value.startsWith("/")) return null;
  const path = value.split(/[?#]/)[0] ?? "";
  return /^\/[\w\-./%]*$/.test(path) ? path.slice(0, 300) : null;
}
