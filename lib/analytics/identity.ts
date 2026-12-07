import {
  SAMPLE_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  VISITOR_STORAGE_KEY,
} from "@/lib/analytics/constants";
import { hasFirstPartyAnalyticsConsent } from "@/lib/analytics/consent";
import { ATTRIBUTION_STORAGE_KEY } from "@/lib/attribution/constants";

/**
 * Visitor / session ids and stored first touch for our own analytics.
 *
 * With Analys consent the ids live in localStorage (visitor) and
 * sessionStorage (session) as before. Without it nothing is written to the
 * browser: the ids live in this module only, so they last for one tab until a
 * full reload. Client-side navigation keeps the module, so one visit still
 * reads as one session on the Visitors page.
 */

/** The stored visitor id lasts 30 days (banner and privacy policy say so). */
const VISITOR_ID_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const VISITOR_ID_AT_KEY = "hp_vid_at";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const memory: {
  visitorId: string | null;
  sessionId: string | null;
  attribution: string | null;
} = { visitorId: null, sessionId: null, attribution: null };

export function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Ingest requires a UUID: never fall back to a non-UUID token.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const n = (Math.random() * 16) | 0;
    const v = ch === "x" ? n : (n & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readStorage(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Quota / private mode: the in-memory copy still works for this tab.
  }
}

function removeStorage(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Blocked storage has nothing to clear.
  }
}

function storeVisitorId(id: string): void {
  writeStorage(localStorage, VISITOR_STORAGE_KEY, id);
  writeStorage(localStorage, VISITOR_ID_AT_KEY, String(Date.now()));
}

/** Stored visitor id, or null once it is older than 30 days (or undated). */
function readFreshVisitorId(): string | null {
  const stored = readStorage(localStorage, VISITOR_STORAGE_KEY);
  if (!stored) return null;
  const at = Number(readStorage(localStorage, VISITOR_ID_AT_KEY));
  if (Number.isFinite(at) && at > 0 && Date.now() - at <= VISITOR_ID_TTL_MS) {
    return stored;
  }
  removeStorage(localStorage, VISITOR_STORAGE_KEY);
  removeStorage(localStorage, VISITOR_ID_AT_KEY);
  return null;
}

export function analyticsVisitorId(): string {
  if (hasFirstPartyAnalyticsConsent()) {
    const hadStored = readStorage(localStorage, VISITOR_STORAGE_KEY) !== null;
    const stored = readFreshVisitorId();
    if (stored) {
      memory.visitorId = stored;
      return stored;
    }
    // Nothing stored yet: keep this tab's pre-consent id so the visit carries
    // on. An expired id is replaced, never reused from memory.
    if (!hadStored && memory.visitorId) {
      storeVisitorId(memory.visitorId);
      return memory.visitorId;
    }
    memory.visitorId = randomId();
    storeVisitorId(memory.visitorId);
    return memory.visitorId;
  }
  memory.visitorId ??= randomId();
  return memory.visitorId;
}

export function analyticsSessionId(): string {
  if (hasFirstPartyAnalyticsConsent()) {
    const stored = readStorage(sessionStorage, SESSION_STORAGE_KEY);
    if (stored && UUID_RE.test(stored)) {
      memory.sessionId = stored;
      return stored;
    }
    memory.sessionId ??= randomId();
    writeStorage(sessionStorage, SESSION_STORAGE_KEY, memory.sessionId);
    return memory.sessionId;
  }
  memory.sessionId ??= randomId();
  return memory.sessionId;
}

/** Session id only if one exists already (booking POST joins it to the visit). */
export function existingAnalyticsSessionId(): string | null {
  if (memory.sessionId && UUID_RE.test(memory.sessionId)) return memory.sessionId;
  if (hasFirstPartyAnalyticsConsent()) {
    const stored = readStorage(sessionStorage, SESSION_STORAGE_KEY);
    if (stored && UUID_RE.test(stored)) return stored;
  }
  return null;
}

/** Raw stored first-touch JSON: localStorage with consent, memory without. */
export function readAttributionRaw(): string | null {
  if (hasFirstPartyAnalyticsConsent()) {
    return readStorage(localStorage, ATTRIBUTION_STORAGE_KEY) ?? memory.attribution;
  }
  return memory.attribution;
}

export function writeAttributionRaw(value: string | null): void {
  memory.attribution = value;
  if (!hasFirstPartyAnalyticsConsent()) return;
  if (value === null) removeStorage(localStorage, ATTRIBUTION_STORAGE_KEY);
  else writeStorage(localStorage, ATTRIBUTION_STORAGE_KEY, value);
}

/**
 * Bring browser storage in line with the current choice. On a grant the ids
 * and first touch already used in this tab are saved, so the heatmap carries
 * on the same session. Without consent every key we may have written before
 * (including under the old banner text) is removed.
 */
export function syncAnalyticsStorage(): void {
  if (typeof window === "undefined") return;
  if (hasFirstPartyAnalyticsConsent()) {
    if (memory.visitorId && !readFreshVisitorId()) {
      storeVisitorId(memory.visitorId);
    }
    if (memory.sessionId && !readStorage(sessionStorage, SESSION_STORAGE_KEY)) {
      writeStorage(sessionStorage, SESSION_STORAGE_KEY, memory.sessionId);
    }
    if (memory.attribution && !readStorage(localStorage, ATTRIBUTION_STORAGE_KEY)) {
      writeStorage(localStorage, ATTRIBUTION_STORAGE_KEY, memory.attribution);
    }
    return;
  }

  // Without consent nothing stored earlier is read back (that would link this
  // visit to old ones); it is only removed. This tab keeps its memory copies.
  removeStorage(localStorage, VISITOR_STORAGE_KEY);
  removeStorage(localStorage, VISITOR_ID_AT_KEY);
  removeStorage(sessionStorage, VISITOR_STORAGE_KEY);
  removeStorage(sessionStorage, SESSION_STORAGE_KEY);
  removeStorage(sessionStorage, SAMPLE_STORAGE_KEY);
  removeStorage(localStorage, ATTRIBUTION_STORAGE_KEY);
}
