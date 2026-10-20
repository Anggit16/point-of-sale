"use client";

import { create } from "zustand";
import { apiFetch } from "@/lib/api";
import { isFresh, markFetched } from "@/lib/cache";
import { emitDomainChange } from "@/lib/sync";
import { useInventoryStore } from "./useInventoryStore";

export interface OrderLine {
  productId: string;
  name: string;
  price: number;
  qty: number;
}

/**
 * Payload sent to POST /api/orders. The server recomputes subtotal, discount,
 * tax and total from the product prices + discountPct, so the client only
 * sends what it knows: the lines, the discount percentage and the tax rate.
 */
export interface PlaceOrderInput {
  customerName: string;
  cashier: string;
  lines: OrderLine[];
  /** Discount percentage (0-100). The server turns this into an amount. */
  discountPct: number;
  paymentMethod: "cash" | "card" | "qris";
  taxRate: number;
  /**
   * Cash only: the money handed over. The server validates it against its
   * own recomputed total and derives the change itself.
   */
  amountPaid?: number;
}

export interface Order {
  id: string;
  customerName: string;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  tax: number;
  taxRate: number;
  total: number;
  /** Money received (card & QRIS orders: equals total). */
  amountPaid: number;
  /** Change handed back (card & QRIS orders: 0). */
  change: number;
  paymentMethod: "cash" | "card" | "qris";
  cashier: string;
  /** "active", or "void" once an admin cancels the order (kept for audit). */
  status: "active" | "void";
  /** Present once voided — when it happened and which admin did it. */
  voidedAt?: string | null;
  voidedByName?: string | null;
  createdAt: string;
}

interface OrderState {
  orders: Order[];
  loading: boolean;
  /**
   * Load order history. Skips the network when data is still fresh (< 30s).
   * Pass `force: true` right after a checkout so the new order shows up.
   */
  hydrate: (options?: { silent?: boolean; force?: boolean }) => Promise<void>;
  /**
   * Create an order on the server. Resolves with the AUTHORITATIVE order
   * (server-computed totals + real order code) so callers can show it in a
   * receipt without re-deriving anything.
   */
  placeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; error?: string; order?: Order }>;
  /**
   * Cancel an order (admin only). The server marks it "void" — kept as an
   * audit trail — AND restores the stock in the same transaction, so both
   * slices are refreshed here, exactly like checkout in reverse.
   */
  voidOrder: (id: string) => Promise<{ ok: boolean; error?: string; order?: Order }>;
}

export const useOrderStore = create<OrderState>()((set, get) => ({
  orders: [],
  loading: false,

  hydrate: async (options) => {
    const silent = options?.silent ?? false;
    // Fresh data → nothing to do (navigation stays instant).
    if (options?.force !== true && isFresh("orders")) return;

    if (!silent) set({ loading: true });
    try {
      const data = await apiFetch<{ orders: Order[] }>("/orders");
      set({ orders: data.orders, loading: false });
      markFetched("orders");
    } catch {
      set({ loading: false });
    }
  },

  placeOrder: async (input) => {
    try {
      const data = await apiFetch<{ order: Order }>("/orders", {
        method: "POST",
        body: JSON.stringify(input),
      });
      // The server decremented stock inside the same transaction, so refresh
      // BOTH slices — forced, because the cache would otherwise skip them
      // (the new order / lower stock would not appear until TTL expiry).
      await Promise.all([
        get().hydrate({ force: true }),
        useInventoryStore.getState().hydrate({ silent: true, force: true }),
      ]);
      emitDomainChange("orders");
      emitDomainChange("products");
      return { ok: true, order: data.order };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  voidOrder: async (id) => {
    try {
      const data = await apiFetch<{ order: Order }>(`/orders/${id}/void`, {
        method: "POST",
      });
      // The server restored the stock in the same transaction — refresh
      // BOTH slices and tell every other tab, mirroring placeOrder.
      await Promise.all([
        get().hydrate({ force: true }),
        useInventoryStore.getState().hydrate({ silent: true, force: true }),
      ]);
      emitDomainChange("orders");
      emitDomainChange("products");
      return { ok: true, order: data.order };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },
}));
