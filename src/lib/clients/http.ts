import { getPersist } from "../db";

export const offline = () => process.env.OFFLINE_MODE === "1" || process.env.OFFLINE_MODE === "true";

/** Generic client name plus an optional contact the operator chooses (MusicBrainz asks for one). */
export function userAgent(): string {
  const contact = process.env.APP_CONTACT?.trim();
  return `SongFamilyTree/0.1 (${contact || "prototype; contact not configured"})`;
}

const DAY = 24 * 60 * 60 * 1000;

// Per-host queue so each host's minimum interval is respected across concurrent calls.
const nextSlot = new Map<string, number>();
async function throttle(host: string, minIntervalMs: number) {
  if (minIntervalMs <= 0) return;
  const now = Date.now();
  const at = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, at + minIntervalMs);
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

export type FetchOptions = {
  headers?: Record<string, string>;
  /** How long a cached response stays fresh. Default: 30 days. */
  ttlMs?: number;
  /** Minimum gap between requests to the same host. */
  minIntervalMs?: number;
  timeoutMs?: number;
  /** Override the cache key (defaults to the URL). Never include secrets. */
  cacheKey?: string;
};

export class HttpError extends Error {
  constructor(
    public status: number,
    url: string,
  ) {
    super(`HTTP ${status} for ${new URL(url).host}${new URL(url).pathname}`);
  }
}

/**
 * GET a JSON URL through the SQLite cache. Each URL is fetched at most once
 * per TTL. 404s are cached too (as null) so misses aren't retried constantly.
 * Returns null when offline or not found.
 */
export async function fetchJsonCached<T>(url: string, opts: FetchOptions = {}): Promise<T | null> {
  const persist = getPersist();
  const key = `http:${opts.cacheKey ?? url}`;
  const ttl = opts.ttlMs ?? 30 * DAY;
  const hit = persist.kvGet(key);
  if (hit && Date.now() - hit.fetchedAt < ttl) {
    return hit.value === "null" ? null : (JSON.parse(hit.value) as T);
  }
  if (offline()) return hit ? (JSON.parse(hit.value) as T) : null;

  const host = new URL(url).host;
  for (let attempt = 0; attempt < 2; attempt++) {
    await throttle(host, opts.minIntervalMs ?? 0);
    const res = await fetch(url, {
      headers: { "User-Agent": userAgent(), Accept: "application/json", ...opts.headers },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
      cache: "no-store",
    });
    if (res.status === 404) {
      persist.kvSet(key, "null");
      return null;
    }
    if ((res.status === 429 || res.status === 503) && attempt === 0) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 1500;
      await new Promise((r) => setTimeout(r, Math.min(wait, 5000)));
      continue;
    }
    if (!res.ok) throw new HttpError(res.status, url);
    const text = await res.text();
    persist.kvSet(key, text);
    return JSON.parse(text) as T;
  }
  return null;
}
