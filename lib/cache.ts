"use client";

/**
 * Tiny freshness cache so screens don't re-fetch data that is already fresh.
 *
 * Every store records a timestamp per data slice ("products", "orders", ...)
 * every time it successfully loads from the API. `isFresh()` answers
 * "should we skip the network round-trip?". Combined with DataSync (which
 * keeps data warm in the background), this removes almost every blocking
 * fetch when switching menus.
 */

const DEFAULT_TTL_MS = 30_000; // data younger than this counts as fresh

const fetchedAt = new Map<string, number>();

/** Mark a slice as freshly loaded right now. */
export function markFetched(slice: string) {
  fetchedAt.set(slice, Date.now());
}

/** True when `slice` was loaded successfully within the last `ttlMs`. */
export function isFresh(slice: string, ttlMs: number = DEFAULT_TTL_MS): boolean {
  const at = fetchedAt.get(slice);
  return at !== undefined && Date.now() - at < ttlMs;
}

/** Forget a slice (e.g. after logout, so the next user starts clean). */
export function invalidate(slice?: string) {
  if (slice) fetchedAt.delete(slice);
  else fetchedAt.clear();
}
