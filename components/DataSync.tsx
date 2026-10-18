"use client";

import { useEffect } from "react";
import { getToken } from "@/lib/api";
import { onDomainChange } from "@/lib/sync";
import { useAuthStore } from "@/store/useAuthStore";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useOrderStore } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useShiftStore } from "@/store/useShiftStore";

/**
 * Keeps every screen fresh WITHOUT a manual page reload. Three layers:
 *
 * 1. Cross-tab events   — another Vendly tab mutated data → refetch instantly
 *                         (see lib/sync.ts, BroadcastChannel + storage fallback)
 * 2. Window refocus     — user returns to this tab after a while → refetch
 *                         (debounced: a quick alt-tab does NOT trigger a burst)
 * 3. Polling            — safety net every POLL_MS while the tab is visible,
 *                         so other devices/cashiers' changes appear too
 *
 * Refreshes are `silent` and skipped while the data is still fresh
 * (see lib/cache.ts), so the PHP dev server — which handles ONE request at a
 * time — is never flooded. Flooding it is what used to make menu switches
 * feel heavy and saves take 1-2s (they queued behind the burst).
 */

const POLL_MS = 30_000; // background safety net
const REFOCUS_MIN_GAP_MS = 10_000; // ignore refocuses closer than this to the last sync

let lastSyncAt = 0;

export default function DataSync() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const refreshProducts = () => {
      if (getToken()) useInventoryStore.getState().hydrate({ silent: true });
    };
    const refreshOrders = () => {
      if (getToken()) useOrderStore.getState().hydrate({ silent: true });
    };
    const refreshSettings = () => {
      if (getToken()) useSettingsStore.getState().hydrate({ silent: true });
    };
    const refreshUsers = () => {
      // Only admins may call /users — skip for cashiers to avoid 403 noise.
      if (getToken() && useAuthStore.getState().user?.role === "admin") {
        useAuthStore.getState().fetchUsers();
      }
    };
    const refreshShifts = () => {
      if (getToken()) useShiftStore.getState().hydrate({ silent: true });
    };

    // Full sweep used by the poll. Each hydrate is a no-op when its slice is
    // still fresh (lib/cache.ts), so a sweep costs almost nothing.
    const refreshAll = () => {
      lastSyncAt = Date.now();
      refreshProducts();
      refreshOrders();
      refreshSettings();
      refreshUsers();
      refreshShifts();
    };

    // 1. Cross-tab events → targeted refetch (someone else just changed this).
    const unsubscribe = onDomainChange((domain) => {
      lastSyncAt = Date.now();
      if (domain === "products") refreshProducts();
      else if (domain === "orders") refreshOrders();
      else if (domain === "settings") refreshSettings();
      else if (domain === "users") refreshUsers();
      else if (domain === "shifts") refreshShifts();
    });

    // 2. Refocus → refresh only after a meaningful absence (debounced), so
    //    alt-tabbing between menus doesn't fire a 4-request burst each time.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastSyncAt < REFOCUS_MIN_GAP_MS) return;
      refreshAll();
    };
    document.addEventListener("visibilitychange", onVisible);

    // 3. Polling safety net while visible. Skips are handled per-slice by
    //    the freshness cache, so this is cheap when nothing changed.
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshAll();
    }, POLL_MS);

    // First paint: warm every slice once (subsequent visits hit the cache).
    refreshAll();

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(intervalId);
    };
  }, []);

  return null;
}
