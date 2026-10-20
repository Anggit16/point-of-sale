"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Calculator, CheckCircle2, Loader2, Printer, X } from "lucide-react";
import type { Shift } from "@/store/useShiftStore";
import { useShiftStore } from "@/store/useShiftStore";
import { useOrderStore } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { formatCurrency } from "@/lib/format";
import { printZReport } from "@/lib/zreport";
import { cn } from "@/lib/utils";

/**
 * Close-shift popup — the Z-report. The cashier counts the drawer, submits
 * it, and gets the stored snapshot back (expected vs counted, over/short).
 * The breakdown shown while typing is a LIVE PREVIEW computed from the same
 * window rules the server applies; after closing, the result view shows the
 * authoritative server figures and can print the 80mm Z-report.
 */
export default function CloseShiftDialog({
  shift,
  onClosed,
  onCancel,
}: {
  shift: Shift;
  onClosed: () => void;
  onCancel: () => void;
}) {
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Shift | null>(null);

  const orders = useOrderStore((s) => s.orders);
  const storeName = useSettingsStore((s) => s.settings.storeName);

  // The preview needs the order window — warm it silently.
  useEffect(() => {
    useOrderStore.getState().hydrate({ silent: true });
  }, []);

  // Mirror of ShiftController::close: cash orders CREATED inside the window
  // (any status) enter the drawer; cash orders VOIDED inside the window
  // (whenever created) left it again. Card and QRIS are cashless — active
  // orders only, reported separately — and totalSales combines every ACTIVE
  // order in the window (cash + card + QRIS), the same grand total the server
  // snapshots. None of card/QRIS/totalSales ever touches the drawer.
  const preview = useMemo(() => {
    const start = new Date(shift.openedAt).getTime();
    let cashIn = 0;
    let refunds = 0;
    let card = 0;
    let qris = 0;
    let totalSales = 0;
    for (const order of orders) {
      const created = new Date(order.createdAt).getTime();
      const voided =
        order.voidedAt != null ? new Date(order.voidedAt).getTime() : null;
      const refundHere = order.paymentMethod === "cash" && voided !== null && voided >= start;
      if (created >= start) {
        if (order.paymentMethod === "cash") cashIn += order.total;
        if (order.status !== "void") {
          if (order.paymentMethod === "card") card += order.total;
          else if (order.paymentMethod === "qris") qris += order.total;
          totalSales += order.total;
        }
      }
      if (refundHere) refunds += order.total;
    }
    return {
      cashIn,
      refunds,
      card,
      qris,
      totalSales,
      expected: shift.openingFloat + cashIn - refunds,
    };
  }, [orders, shift]);

  const value = Number(counted);
  const valid = counted.trim() !== "" && Number.isFinite(value) && value >= 0;
  const diffPreview = valid
    ? Math.round((value - preview.expected) * 100) / 100
    : null;

  const handleClose = async () => {
    if (!valid || closing) return;
    setClosing(true);
    setError(null);
    const result = await useShiftStore
      .getState()
      .closeShift(shift.id, value, note.trim() || undefined);
    setClosing(false);
    if (!result.ok || !result.shift) {
      setError(result.error ?? "Failed to close the shift.");
      return;
    }
    setDone(result.shift);
  };

  const inputClass =
    "h-12 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 text-lg font-bold tabular-nums text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

  const popup = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Close shift"
      onClick={done ? onClosed : onCancel}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-sm flex-col gap-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
      >
        {done ? (
          <>
            {/* Result — the authoritative server snapshot */}
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Shift #{done.id} closed
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  The drawer was counted — figures below are stored forever.
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Expected cash</span>
                <span className="font-bold tabular-nums text-slate-800">
                  {formatCurrency(done.expectedCash ?? 0)}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Counted cash</span>
                <span className="font-bold tabular-nums text-slate-800">
                  {formatCurrency(done.countedCash ?? 0)}
                </span>
              </div>
              <div
                className={cn(
                  "flex justify-between border-t border-dashed border-slate-200 pt-2 text-base font-extrabold",
                  (done.difference ?? 0) === 0
                    ? "text-emerald-600"
                    : (done.difference ?? 0) > 0
                      ? "text-blue-600"
                      : "text-red-600",
                )}
              >
                <span>
                  {(done.difference ?? 0) === 0
                    ? "Balanced"
                    : (done.difference ?? 0) > 0
                      ? "Over"
                      : "Short"}
                </span>
                <span className="tabular-nums">
                  {(done.difference ?? 0) > 0 ? "+" : (done.difference ?? 0) < 0 ? "−" : ""}
                  {formatCurrency(Math.abs(done.difference ?? 0))}
                </span>
              </div>

              {/* Cashless sales + combined takings — from the server snapshot */}
              <div className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                <div className="flex justify-between text-slate-500">
                  <span>Card (non-cash)</span>
                  <span className="font-bold tabular-nums text-slate-800">
                    {formatCurrency(done.cardTotal ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>QRIS (non-cash)</span>
                  <span className="font-bold tabular-nums text-slate-800">
                    {formatCurrency(done.qrTotal ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 font-extrabold text-slate-800">
                  <span>Total sales</span>
                  <span className="tabular-nums">
                    {formatCurrency(done.totalSales ?? 0)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => printZReport(done, storeName)}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700"
              >
                <Printer className="h-4 w-4" />
                Print Z-report
              </button>
              <button
                type="button"
                onClick={onClosed}
                className="h-12 flex-1 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <Calculator className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Close shift #{shift.id}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Count the drawer, then submit the total.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                disabled={closing}
                aria-label="Close"
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Breakdown preview — drawer reconciliation (cash only), then the
                cashless sales + combined takings the server also snapshots. */}
            <div className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Opening float</span>
                <span className="tabular-nums text-slate-700">
                  {formatCurrency(shift.openingFloat)}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Cash in</span>
                <span className="tabular-nums text-slate-700">
                  +{formatCurrency(preview.cashIn)}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Cash refunds (void)</span>
                <span className="tabular-nums text-slate-700">
                  −{formatCurrency(preview.refunds)}
                </span>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 font-bold text-slate-800">
                <span>Expected in drawer</span>
                <span className="tabular-nums">{formatCurrency(preview.expected)}</span>
              </div>

              {/* Non-cash sales + combined takings — never in the drawer. */}
              <div className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                <div className="flex justify-between text-slate-500">
                  <span>Card (non-cash)</span>
                  <span className="tabular-nums text-slate-700">
                    {formatCurrency(preview.card)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>QRIS (non-cash)</span>
                  <span className="tabular-nums text-slate-700">
                    {formatCurrency(preview.qris)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 font-bold text-slate-800">
                  <span>Total sales</span>
                  <span className="tabular-nums">
                    {formatCurrency(preview.totalSales)}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Total sales = cash + card + QRIS. Card & QRIS are cashless —
                  they never enter the drawer.
                </p>
              </div>
            </div>

            {/* Counted cash + live difference */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Counted cash (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                autoFocus
                value={counted}
                onChange={(e) => setCounted(e.target.value)}
                placeholder="0"
                disabled={closing}
                className={cn("mt-1.5", inputClass)}
              />
              {diffPreview !== null && (
                <div
                  className={cn(
                    "mt-2 flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold",
                    diffPreview === 0
                      ? "bg-emerald-50 text-emerald-600"
                      : diffPreview > 0
                        ? "bg-blue-50 text-blue-600"
                        : "bg-red-50 text-red-600",
                  )}
                >
                  <span>
                    {diffPreview === 0
                      ? "Balanced"
                      : diffPreview > 0
                        ? "Over"
                        : "Short"}
                  </span>
                  <span className="tabular-nums">
                    {diffPreview > 0 ? "+" : diffPreview < 0 ? "−" : ""}
                    {formatCurrency(Math.abs(diffPreview))}
                  </span>
                </div>
              )}
            </div>

            {/* Optional difference note */}
            <input
              type="text"
              maxLength={255}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Difference note (optional)"
              disabled={closing}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-600/10"
            />

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                {error}
              </p>
            )}

            {/* Actions */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={!valid || closing}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700 disabled:opacity-50"
              >
                {closing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Calculator className="h-4 w-4" />
                )}
                {closing ? "Closing…" : "Confirm close"}
              </button>
              <button
                type="button"
                onClick={onCancel}
                disabled={closing}
                className="h-12 rounded-2xl border border-slate-200 px-5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(popup, document.body);
}
