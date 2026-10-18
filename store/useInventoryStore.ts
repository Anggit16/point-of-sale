"use client";

import { create } from "zustand";
import { apiFetch } from "@/lib/api";
import { isFresh, markFetched } from "@/lib/cache";
import { emitDomainChange } from "@/lib/sync";
import type { Product } from "@/lib/types";

export const LOW_STOCK_THRESHOLD = 5;

export interface ProductInput {
  name: string;
  price: number;
  stock: number;
  categoryId: string;
  emoji: string;
}

export type InventoryResult = { ok: boolean; error?: string };

interface InventoryState {
  products: Product[];
  loading: boolean;
  /**
   * Load products. Skips the network when data is still fresh (< 30s —
   * DataSync keeps it warm), so switching menus is instant. Mutations and
   * `force: true` always bypass the cache.
   */
  hydrate: (options?: { silent?: boolean; force?: boolean }) => Promise<void>;
  addProduct: (input: ProductInput) => Promise<InventoryResult>;
  updateProduct: (id: string, changes: Partial<ProductInput>) => Promise<InventoryResult>;
  removeProduct: (id: string) => Promise<InventoryResult>;
  adjustStock: (id: string, delta: number) => Promise<void>;
}

export const useInventoryStore = create<InventoryState>()((set, get) => ({
  products: [],
  loading: false,

  hydrate: async (options) => {
    const silent = options?.silent ?? false;
    // Fresh data → nothing to do (navigation stays instant).
    if (options?.force !== true && isFresh("products")) return;

    if (!silent) set({ loading: true });
    try {
      const data = await apiFetch<{ products: Product[] }>("/products");
      set({ products: data.products, loading: false });
      markFetched("products");
    } catch {
      set({ loading: false });
    }
  },

  addProduct: async (input) => {
    try {
      await apiFetch("/products", {
        method: "POST",
        body: JSON.stringify(input),
      });
      // Force: the cache would otherwise skip this and hide the new product.
      await get().hydrate({ force: true });
      emitDomainChange("products");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  updateProduct: async (id, changes) => {
    try {
      await apiFetch(`/products/${id}`, {
        method: "PUT",
        body: JSON.stringify(changes),
      });
      await get().hydrate({ force: true });
      emitDomainChange("products");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  removeProduct: async (id) => {
    try {
      await apiFetch(`/products/${id}`, { method: "DELETE" });
      await get().hydrate({ force: true });
      emitDomainChange("products");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  /**
   * Optimistic stock adjustment: the UI updates INSTANTLY (no round-trip),
   * then the change is sent to the server in the background and reconciled
   * silently. This is what makes rapid +/- tapping feel light. If the server
   * rejects it, the store re-syncs to the authoritative value.
   */
  adjustStock: async (id, delta) => {
    const previous = get().products;

    // 1. Apply locally right away — clamp at 0 like the server does.
    set((s) => ({
      products: s.products.map((p) =>
        p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p,
      ),
    }));

    try {
      // 2. Persist in the background (silent — no spinner, no full reload).
      await apiFetch(`/products/${id}/stock`, {
        method: "POST",
        body: JSON.stringify({ delta }),
      });
      emitDomainChange("products");
    } catch {
      // 3. Rejected → roll back to the last known server state.
      set({ products: previous });
    }
  },
}));
