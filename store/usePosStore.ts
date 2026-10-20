"use client";

import { create } from "zustand";
import { useInventoryStore } from "./useInventoryStore";
import type { CartLine } from "@/lib/types";

/**
 * Cart / POS store.
 *
 * Products are read live from the inventory store, so stock changes and
 * product edits made on the Inventory page are immediately visible here.
 */

/** Tax rate applied to the discounted subtotal (default 10%). */
export const TAX_RATE = 0.1;

/** Generate a short, human-friendly order id, e.g. "ORD-K4J2X" */
function newOrderId(): string {
  return `ORD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

/** Look up a product in the inventory store. */
const findProduct = (id: string) =>
  useInventoryStore.getState().products.find((p) => p.id === id);

interface PosState {
  /* Filter state (center area) */
  query: string;
  categoryId: string; // "all" or a category id

  /* Cart state (right panel) */
  cart: CartLine[];
  customerId: string;
  discountPct: number; // 0–100
  /**
   * Payment method selected at the POS. All three (cash, card, qris) are sent
   * to the backend, which validates them in OrderController.
   */
  paymentMethod: "cash" | "card" | "qris";
  orderId: string;

  /* Actions */
  setQuery: (query: string) => void;
  setCategoryId: (id: string) => void;
  setCustomerId: (id: string) => void;
  setDiscountPct: (pct: number) => void;
  setPaymentMethod: (method: "cash" | "card" | "qris") => void;
  qtyInCart: (productId: string) => number;
  addToCart: (productId: string) => void;
  increment: (productId: string) => void;
  decrement: (productId: string) => void;
  removeLine: (productId: string) => void;
  clearCart: () => void;
  /** Finalize the order and return the completed order id. */
  checkout: () => string;
}

export const usePosStore = create<PosState>()((set, get) => ({
  query: "",
  categoryId: "all",
  cart: [],
  customerId: "walk-in",
  discountPct: 0,
  // Cash first: the default flow opens the tender dialog (money received &
  // change) right after Charge, which is what a walk-in store does most.
  paymentMethod: "cash",
  orderId: newOrderId(),

  setQuery: (query) => set({ query }),
  setCategoryId: (categoryId) => set({ categoryId }),
  setCustomerId: (customerId) => set({ customerId }),
  setDiscountPct: (discountPct) => set({ discountPct }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod }),

  qtyInCart: (productId) =>
    get().cart.find((l) => l.productId === productId)?.qty ?? 0,

  addToCart: (productId) => {
    const product = findProduct(productId);
    if (!product || product.stock <= 0) return;
    // Stock guard: never sell more than what is on hand.
    if (get().qtyInCart(productId) >= product.stock) return;
    set((s) => ({
      cart: s.cart.some((l) => l.productId === productId)
        ? s.cart.map((l) =>
            l.productId === productId ? { ...l, qty: l.qty + 1 } : l,
          )
        : [...s.cart, { productId, qty: 1 }],
    }));
  },

  increment: (productId) => get().addToCart(productId),

  decrement: (productId) =>
    set((s) => ({
      cart: s.cart
        .map((l) => (l.productId === productId ? { ...l, qty: l.qty - 1 } : l))
        .filter((l) => l.qty > 0), // remove lines that drop to zero
    })),

  removeLine: (productId) =>
    set((s) => ({ cart: s.cart.filter((l) => l.productId !== productId) })),

  clearCart: () => set({ cart: [], discountPct: 0 }),

  checkout: () => {
    const { orderId } = get();
    // TODO (real app): POST the order payload to your backend here.
    // The order snapshot is saved to the order history by the OrderPanel.
    // Reset the terminal for the next customer and hand out a fresh order id.
    set({ cart: [], discountPct: 0, orderId: newOrderId() });
    return orderId;
  },
}));

/* ------------------------------------------------------------------ */
/*  Derived totals (pure helper — easy to unit test)                   */
/* ------------------------------------------------------------------ */

export interface CartTotals {
  subtotal: number;
  discount: number; // absolute amount
  tax: number;
  total: number;
}

export function cartTotals(cart: CartLine[], discountPct: number, taxRate: number = TAX_RATE): CartTotals {
  const subtotal = cart.reduce((sum, line) => {
    const product = findProduct(line.productId);
    return sum + (product ? product.price * line.qty : 0);
  }, 0);
  const discount = (subtotal * discountPct) / 100;
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * taxRate;
  return { subtotal, discount, tax, total: taxable + tax };
}
