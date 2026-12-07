/**
 * Admin JSON routes take cookies, so a write must come from the admin page
 * itself: a browser on another site always sends its own Origin.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}
