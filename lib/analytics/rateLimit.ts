import {
  INGEST_RATE_LIMIT,
  INGEST_RATE_WINDOW_MS,
  MAX_IP_LENGTH,
} from "@/lib/analytics/constants";

type Bucket = {
  timestamps: number[];
};

const hits = new Map<string, Bucket>();

function prune(bucket: Bucket, now: number): void {
  bucket.timestamps = bucket.timestamps.filter(
    (stamp) => now - stamp < INGEST_RATE_WINDOW_MS
  );
}

export function ingestAllowed(ip: string | null): boolean {
  const key = ip?.trim() || "unknown";
  const now = Date.now();
  const bucket = hits.get(key) ?? { timestamps: [] };
  prune(bucket, now);

  if (bucket.timestamps.length >= INGEST_RATE_LIMIT) {
    hits.set(key, bucket);
    return false;
  }

  bucket.timestamps.push(now);
  hits.set(key, bucket);

  if (hits.size > 5_000) {
    for (const [entryKey, entry] of hits) {
      prune(entry, now);
      if (entry.timestamps.length === 0) hits.delete(entryKey);
    }
  }

  return true;
}

/** Normalize a typed or header IP; returns null when empty or invalid. */
export function sanitizeVisitorIp(value: string | null | undefined): string | null {
  if (!value) return null;
  const ip = value.trim();
  if (!ip || ip.length > MAX_IP_LENGTH) return null;
  if (!/^[0-9a-fA-F.:]+$/.test(ip)) return null;
  return ip;
}

function sanitizeIp(value: string | null): string | null {
  return sanitizeVisitorIp(value);
}

/**
 * The visitor's IP. Vercel sets `x-vercel-forwarded-for` and `x-real-ip`
 * itself, so those come first; the leftmost `x-forwarded-for` entry is
 * whatever the client sent and is only a fallback (local runs, other hosts).
 * Rate limits key on this, so a spoofed X-Forwarded-For must not win.
 */
export function clientIpFromRequest(request: Request): string | null {
  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) {
    const first = sanitizeIp(vercel.split(",")[0] ?? null);
    if (first) return first;
  }
  const real = sanitizeIp(request.headers.get("x-real-ip"));
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = sanitizeIp(forwarded.split(",")[0] ?? null);
    if (first) return first;
  }
  return null;
}
