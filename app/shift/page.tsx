"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Banknote,
  Calculator,
  CreditCard,
  Download,
  Loader2,
  Printer,
  QrCode,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import CloseShiftDialog from "@/components/shift/CloseShiftDialog";
import OpenShiftDialog from "@/components/shift/OpenShiftDialog";
import { currentOpenShift, useShiftStore } from "@/store/useShiftStore";
import { useOrderStore } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { downloadCsv, type CsvRow } from "@/lib/csv";
import { formatCurrency } from "@/lib/format";
import { printZReport } from "@/lib/zreport";
import { cn } from "@/lib/utils";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Shift page (admin & cashier) — the daily cash ritual: open the drawer
 * count, sell all day, then close with a counted Z-report. Every closed
 * shift keeps its snapshot (expected vs counted, over/short) forever.
 */
export default function ShiftPage() {
  const shifts = useShiftStore((s) => s.shifts);
  const loading = useShiftStore((s) => s.loading);
  const hydrateShifts = useShiftStore((s) => s.hydrate);
  const openShift = useShiftStore(currentOpenShift);
  const orders = useOrderStore((s) => s.orders);
  const storeName = useSettingsStore((s) => s.settings.storeName);

  const [showOpen, setShowOpen] = useState(false);
  const [showClose, setShowClose] = useState(false);

  useEffect(() => {
    hydrateShifts();
    useOrderStore.getState().hydrate({ silent: true });
  }, [hydrateShifts]);

  const closedShifts = useMemo(
    () => shifts.filter((s) => s.status === "closed"),
    [shifts],
  );

  // Live running totals for the open shift — the same window rules the
  // server applies when closing (created-in-window cash, voided-in-window
  // refunds, active card & QRIS, active sales for the combined total).
  const running = useMemo(() => {
    if (!openShift) return null;
    const start = new Date(openShift.openedAt).getTime();
    let cashIn = 0;
    let refunds = 0;
    let card = 0;
    let qris = 0;
    let totalSales = 0;
    for (const order of orders) {
      const created = new Date(order.createdAt).getTime();
      const voided =
        order.voidedAt != null ? new Date(order.voidedAt).getTime() : null;
      if (created >= start) {
        if (order.paymentMethod === "cash") cashIn += order.total;
        if (order.status !== "void") {
          if (order.paymentMethod === "card") card += order.total;
          else if (order.paymentMethod === "qris") qris += order.total;
          totalSales += order.total;
        }
      }
      if (order.paymentMethod === "cash" && voided !== null && voided >= start) {
        refunds += order.total;
      }
    }
    return {
      cashIn,
      refunds,
      card,
      qris,
      totalSales,
      expected: openShift.openingFloat + cashIn - refunds,
    };
  }, [openShift, orders]);

  const exportHistory = () => {
    const today = new Date().toISOString().slice(0, 10);
    const rows: CsvRow[] = [
      [storeName],
      ["Shift history (Z-report)"],
      ["Currency", "IDR"],
      ["Generated", new Date().toLocaleString()],
      [],
      [
        "Shift",
        "Cashier",
        "Opened",
        "Closed",
        "Opening float",
        "Cash in",
        "Cash refunds",
        "Card",
        "QRIS",
        "Total sales",
        "Expected",
        "Counted",
        "Difference",
        "Note",
      ],
      ...closedShifts.map(
        (s): CsvRow => [
          s.id,
          s.cashier,
          new Date(s.openedAt).toLocaleString(),
          s.closedAt ? new Date(s.closedAt).toLocaleString() : "",
          s.openingFloat,
          s.cashIn ?? "",
          s.refunds ?? "",
          s.cardTotal ?? "",
          s.qrTotal ?? "",
          s.totalSales ?? "",
          s.expectedCash ?? "",
          s.countedCash ?? "",
          s.difference ?? "",
          s.note ?? "",
        ],
      ),
    ];
    downloadCsv(`vendly-shifts-${today}.csv`, rows);
  };

  return (
    <AuthGuard roles={["admin", "cashier"]}>
      <AppShell>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Shift</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Open the drawer, sell, then close with a counted Z-report.
                </p>
              </div>
              <button
                onClick={exportHistory}
                disabled={closedShifts.length === 0}
                title="Export closed shifts as CSV"
                className={cn(
                  "flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold shadow-sm transition",
                  closedShifts.length === 0
                    ? "cursor-not-allowed text-slate-300"
                    : "text-slate-600 hover:border-slate-300 hover:bg-slate-50",
                )}
              >
                <Download className="h-4 w-4" />
                Export CSV
              </button>
            </div>

            {/* Current shift */}
            {loading && shifts.length === 0 ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              </div>
            ) : openShift ? (
              <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Wallet className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="flex items-center gap-2 text-base font-bold text-slate-900">
                        Shift #{openShift.id}
                        <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-600">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                          Open
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {openShift.cashier} · opened {when(openShift.openedAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowClose(true)}
                    className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700"
                  >
                    <Calculator className="h-4 w-4" />
                    Close shift
                  </button>
                </div>

                {/* Running totals */}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Opening float
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-800">
                      {formatCurrency(openShift.openingFloat)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      <Banknote className="h-3 w-3" /> Cash in
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-800">
                      {formatCurrency(running?.cashIn ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Refunds (void)
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-800">
                      −{formatCurrency(running?.refunds ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      <CreditCard className="h-3 w-3" /> Card
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-800">
                      {formatCurrency(running?.card ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      <QrCode className="h-3 w-3" /> QRIS
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-800">
                      {formatCurrency(running?.qris ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-blue-500">
                      <TrendingUp className="h-3 w-3" /> Total sales
                    </p>
                    <p className="mt-1 text-sm font-extrabold tabular-nums text-blue-700">
                      {formatCurrency(running?.totalSales ?? 0)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-emerald-600">
                    Expected so far
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-emerald-700">
                    {formatCurrency(running?.expected ?? 0)}
                  </span>
                </div>
              </section>
            ) : (
              <section className="grid place-items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                  <Wallet className="h-6 w-6" />
                </span>
                <p className="mt-3 text-sm font-bold text-slate-700">
                  No shift open
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-400">
                  Count the drawer and open a shift to start — the POS will
                  ask for it before the first charge too.
                </p>
                <button
                  onClick={() => setShowOpen(true)}
                  className="mt-4 flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700"
                >
                  <Wallet className="h-4 w-4" />
                  Open shift
                </button>
              </section>
            )}

            {/* History */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800">Shift history</h2>
              {closedShifts.length === 0 ? (
                <div className="grid place-items-center py-8 text-center">
                  <Receipt className="h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-400">
                    No closed shifts yet — the Z-report appears here after the
                    first close.
                  </p>
                </div>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <th className="pb-2 pr-3">#</th>
                        <th className="pb-2 pr-3">Closed</th>
                        <th className="pb-2 pr-3">Cashier</th>
                        <th className="pb-2 pr-3 text-right">Float</th>
                        <th className="pb-2 pr-3 text-right">Cash in</th>
                        <th className="pb-2 pr-3 text-right">Refunds</th>
                        <th className="pb-2 pr-3 text-right">Card</th>
                        <th className="pb-2 pr-3 text-right">Expected</th>
                        <th className="pb-2 pr-3 text-right">Counted</th>
                        <th className="pb-2 pr-3 text-right">Difference</th>
                        <th className="pb-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {closedShifts.map((shift) => {
                        const diff = shift.difference ?? 0;
                        return (
                          <tr key={shift.id}>
                            <td className="py-2.5 pr-3 font-semibold text-slate-700">
                              #{shift.id}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-slate-500">
                              {shift.closedAt ? when(shift.closedAt) : "—"}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">
                              {shift.cashier}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                              {formatCurrency(shift.openingFloat)}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                              {formatCurrency(shift.cashIn ?? 0)}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                              −{formatCurrency(shift.refunds ?? 0)}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">
                              {formatCurrency(shift.cardTotal ?? 0)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-slate-800">
                              {formatCurrency(shift.expectedCash ?? 0)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-slate-800">
                              {formatCurrency(shift.countedCash ?? 0)}
                            </td>
                            <td
                              className={cn(
                                "whitespace-nowrap py-2.5 pr-3 text-right font-bold tabular-nums",
                                diff === 0
                                  ? "text-emerald-600"
                                  : diff > 0
                                    ? "text-blue-600"
                                    : "text-red-600",
                              )}
                            >
                              {diff > 0 ? "+" : diff < 0 ? "−" : ""}
                              {formatCurrency(Math.abs(diff))}
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                onClick={() => printZReport(shift, storeName)}
                                title="Print this Z-report"
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
                              >
                                <Printer className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Open-shift popup */}
        <AnimatePresence>
          {showOpen && (
            <OpenShiftDialog
              onOpened={() => setShowOpen(false)}
              onCancel={() => setShowOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Close-shift / Z-report popup */}
        <AnimatePresence>
          {showClose && openShift && (
            <CloseShiftDialog
              shift={openShift}
              onClosed={() => setShowClose(false)}
              onCancel={() => setShowClose(false)}
            />
          )}
        </AnimatePresence>
      </AppShell>
    </AuthGuard>
  );
}
