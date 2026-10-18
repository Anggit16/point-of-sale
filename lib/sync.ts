/**
 * Cross-tab change notification (same browser).
 *
 * When one tab mutates data (checkout, product edit, settings save, ...),
 * it calls `emitDomainChange(domain)` so every other Vendly tab immediately
 * re-fetches that slice of data from the API.
 *
 * BroadcastChannel is used when available (all modern browsers); a
 * `localStorage` storage-event fallback covers the rest. Refetching never
 * emits, so there are no feedback loops.
 */

const CHANNEL_NAME = "vendly-sync";
const STORAGE_KEY = "vendly-sync-ping";

export type Domain = "products" | "orders" | "settings" | "users" | "shifts";

type Listener = (domain: Domain) => void;

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;
let started = false;

function handleMessage(domain: unknown) {
  if (
    domain === "products" ||
    domain === "orders" ||
    domain === "settings" ||
    domain === "users" ||
    domain === "shifts"
  ) {
    listeners.forEach((listener) => listener(domain));
  }
}

function ensureStarted() {
  if (started || typeof window === "undefined") return;
  started = true;

  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event) => handleMessage(event.data?.domain);
  }

  // Fallback for browsers without BroadcastChannel.
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        handleMessage((JSON.parse(event.newValue) as { domain?: unknown }).domain);
      } catch {
        // ignore malformed pings
      }
    }
  });
}

/** Notify every OTHER tab that `domain` data changed. Never notifies the caller. */
export function emitDomainChange(domain: Domain) {
  if (typeof window === "undefined") return;
  ensureStarted();

  if (channel) {
    channel.postMessage({ domain });
    return;
  }

  try {
    // storage events only fire in other tabs — exactly what we need.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ domain, at: Date.now() }),
    );
  } catch {
    // storage unavailable — cross-tab sync silently disabled
  }
}

/** Subscribe to cross-tab changes. Returns an unsubscribe function. */
export function onDomainChange(listener: Listener): () => void {
  ensureStarted();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
