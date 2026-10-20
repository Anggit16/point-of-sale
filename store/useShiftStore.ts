"use client";

import { create } from "zustand";
import { apiFetch } from "@/lib/api";
import { isFresh, markFetched } from "@/lib/cache";
import { emitDomainChange } from "@/lib/sync";

export interface Shift {
  id: number;
  cashier: string;
  openingFloat: number;
  openedAt: string;
  closedAt: string | null;
  /** Z-report snapshot — null while the shift is still open. */
  cashIn: number | null;
  refunds: number | null;
  cardTotal: number | null;
  /** QRIS sales in the window (active orders), cashless like card. */
  qrTotal: number | null;
  /** Combined takings (cash + card + QRIS), active orders — grand total. */
  totalSales: number | null;
  expectedCash: number | null;
  countedCash: number | null;
  difference: number | null;
  note: string | null;
  status: "open" | "closed";
}

export type ShiftResult = { ok: boolean; error?: string; shift?: Shift };

interface ShiftState {
  shifts: Shift[];
  loading: boolean;
  /** Load shift history + the currently open shift (fresh < 30s). */
  hydrate: (options?: { silent?: boolean; force?: boolean }) => Promise<void>;
  openShift: (openingFloat: number) => Promise<ShiftResult>;
  closeShift: (id: number, countedCash: number, note?: string) => Promise<ShiftResult>;
}

/** Selector: the single shift that is currently open (or null). */
export const currentOpenShift = (state: ShiftState): Shift | null =>
  state.shifts.find((s) => s.status === "open") ?? null;

export const useShiftStore = create<ShiftState>()((set, get) => ({
  shifts: [],
  loading: false,

  hydrate: async (options) => {
    const silent = options?.silent ?? false;
    if (options?.force !== true && isFresh("shifts")) return;

    if (!silent) set({ loading: true });
    try {
      const data = await apiFetch<{ shifts: Shift[] }>("/shifts");
      set({ shifts: data.shifts, loading: false });
      markFetched("shifts");
    } catch {
      set({ loading: false });
    }
  },

  openShift: async (openingFloat) => {
    try {
      const data = await apiFetch<{ shift: Shift }>("/shifts", {
        method: "POST",
        body: JSON.stringify({ openingFloat }),
      });
      await get().hydrate({ force: true });
      emitDomainChange("shifts");
      return { ok: true, shift: data.shift };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },

  closeShift: async (id, countedCash, note) => {
    try {
      const data = await apiFetch<{ shift: Shift }>(`/shifts/${id}/close`, {
        method: "POST",
        body: JSON.stringify({ countedCash, ...(note ? { note } : {}) }),
      });
      await get().hydrate({ force: true });
      emitDomainChange("shifts");
      return { ok: true, shift: data.shift };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Failed" };
    }
  },
}));
