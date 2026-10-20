"use client";

import { create } from "zustand";
import { apiFetch } from "@/lib/api";
import { isFresh, markFetched } from "@/lib/cache";
import { emitDomainChange } from "@/lib/sync";

export interface StoreSettings {
  storeName: string;
  tagline: string;
  address: string;
  phone: string;
  taxPct: number;
  receiptFooter: string;
  /** Master discount switch — when off, the POS hides the discount row and the server rejects any discount. */
  discountEnabled: boolean;
  /** Admin-managed percentages a cashier may pick at the POS. */
  discountPresets: number[];
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "Vendly Store",
  tagline: "Point of Sale",
  address: "",
  phone: "",
  taxPct: 10,
  receiptFooter: "Thank you for your purchase!",
  discountEnabled: false,
  discountPresets: [5, 10, 15, 20],
};

interface SettingsState {
  settings: StoreSettings;
  loading: boolean;
  /**
   * Load settings. Skips the network entirely when the data is still fresh
   * (< 30s old — DataSync keeps it warm), so menu switches feel instant.
   * Pass `force: true` to always hit the API.
   */
  hydrate: (options?: { silent?: boolean; force?: boolean }) => Promise<void>;
  /**
   * OPTIMISTIC save: the new values are applied to the store immediately
   * (the tax label at checkout updates instantly), then persisted in the
   * background. If the server rejects them, the previous values are restored
   * and the error is surfaced to the caller.
   */
  updateSettings: (
    changes: Partial<StoreSettings>,
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loading: false,

  hydrate: async (options) => {
    const silent = options?.silent ?? false;
    // Fresh data → nothing to do. This is what makes navigation snappy.
    if (options?.force !== true && isFresh("settings")) return;

    if (!silent) set({ loading: true });
    try {
      const data = await apiFetch<{ settings: StoreSettings }>("/settings");
      set({ settings: data.settings, loading: false });
      markFetched("settings");
    } catch {
      set({ loading: false });
    }
  },

  updateSettings: async (changes) => {
    const previous = get().settings;

    // 1. Optimistic: apply instantly so the UI (and the POS tax label)
    //    reflects the new values without waiting for the round-trip.
    set({ settings: { ...previous, ...changes } });

    try {
      // 2. Persist in the background; the response is authoritative.
      const data = await apiFetch<{ settings: StoreSettings }>("/settings", {
        method: "PUT",
        body: JSON.stringify(changes),
      });
      set({ settings: data.settings });
      markFetched("settings");
      emitDomainChange("settings");
      return { ok: true };
    } catch (e) {
      // 3. Rejected → roll back so the UI never lies about saved state.
      set({ settings: previous });
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },
}));
