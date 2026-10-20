"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Banknote,
  CreditCard,
  Download,
  Loader2,
  QrCode,
  Receipt,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import { useOrderStore } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import {
  activeOrders,
  filterOrdersByPeriod,
  summarizeOrders,
  type Period,
} from "@/lib/stats";
import { downloadCsv, type CsvRow } from "@/lib/csv";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const PERIODS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "all", label: "All time" },
];

/**
 * Reports (admin & cashier) — sales statistics for a selected period,
 * computed live from the order history loaded from the API.
 */
export default function ReportsPage() {
  const orders = useOrderStore((s) => s.orders);
  const loading = useOrderStore((s) => s.loading);
  const hydrate = useOrderStore((s) => s.hydrate);
  const settings = useSettingsStore((s) => s.settings);
  const [period, setPeriod] = useState<Period>("today");

  // Load order history from the API on mount.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Voided orders never appear here — a sales report measures real sales.
  const filtered = useMemo(
    () => filterOrdersByPeriod(activeOrders(orders), period),
    [orders, period],
  );
  const summary = useMemo(() => summarizeOrders(filtered), [filtered]);

  const periodLabel = PERIODS.find((p) => p.id === period)?.label ?? period;

  /**
   * Export the CURRENT period as a CSV spreadsheet: a summary block, one row
   * per transaction and the product performance table — matching what's on
   * screen. Runs fully client-side (no server round-trip).
   */
  const exportSalesReport = () => {
    const today = new Date().toISOString().slice(0, 10);
    const rows: CsvRow[] = [
      [settings.storeName],
      ["Sales report", periodLabel],
      ["Currency", "IDR"],
      ["Generated", new Date().toLocaleString()],
      [],
      ["SUMMARY"],
      ["Revenue", summary.revenue],
      ["Orders", summary.orderCount],
      ["Items sold", summary.itemsSold],
      ["Average sale", summary.avgTransaction],
      ["Cash total", summary.cashTotal],
      ["Card total", summary.cardTotal],
      ["QRIS total", summary.qrisTotal],
      [],
      ["TRANSACTIONS"],
      [
        "Order ID",
        "Date",
        "Customer",
        "Cashier",
        "Items",
        "Subtotal",
        "Discount",
        "Tax",
        "Total",
        "Payment",
      ],
      ...filtered.map(
        (o): CsvRow => [
          o.id,
          new Date(o.createdAt).toLocaleString(),
          o.customerName,
          o.cashier,
          o.lines.reduce((n, l) => n + l.qty, 0),
          o.subtotal,
          o.discount,
          o.tax,
          o.total,
          o.paymentMethod === "qris"
            ? "QRIS"
            : o.paymentMethod === "card"
              ? "Card"
              : "Cash",
        ],
      ),
      [],
      ["PRODUCT PERFORMANCE"],
      ["Product", "Qty sold", "Revenue"],
      ...summary.productStats.map((p): CsvRow => [p.name, p.qty, p.revenue]),
    ];
    downloadCsv(`vendly-report-${period}-${today}.csv`, rows);
  };

  const cashPct =
    summary.revenue > 0 ? (summary.cashTotal / summary.revenue) * 100 : 0;
  const cardPct =
    summary.revenue > 0 ? (summary.cardTotal / summary.revenue) * 100 : 0;
  const qrisPct =
    summary.revenue > 0 ? (summary.qrisTotal / summary.revenue) * 100 : 0;

  if (loading && orders.length === 0) {
    return (
      <AuthGuard roles={["admin", "cashier"]}>
        <AppShell>
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          </div>
        </AppShell>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard roles={["admin", "cashier"]}>
      <AppShell>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Reports</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Sales performance for the selected period.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* Export the visible period as CSV */}
                <button
                  onClick={exportSalesReport}
                  disabled={filtered.length === 0}
                  title="Export this period as CSV"
                  className={cn(
                    "flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold shadow-sm transition",
                    filtered.length === 0
                      ? "cursor-not-allowed text-slate-300"
                      : "text-slate-600 hover:border-slate-300 hover:bg-slate-50",
                  )}
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </button>
                {/* Period picker */}
                <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                  {PERIODS.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setPeriod(option.id)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                        period === option.id
                          ? "bg-blue-600 text-white"
                          : "text-slate-500 hover:bg-slate-100",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-slate-400">
                  <Banknote className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Revenue
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
                  {formatCurrency(summary.revenue)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-slate-400">
                  <Receipt className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Orders
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
                  {summary.orderCount}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-slate-400">
                  <ShoppingBag className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Items sold
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
                  {summary.itemsSold}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-slate-400">
                  <TrendingUp className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Avg. sale
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
                  {formatCurrency(summary.avgTransaction)}
                </p>
              </div>
            </div>

            {/* Payment method breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800">
                Payment methods
              </h2>
              <div className="mt-4 space-y-3">
                <div>
                  <div className="flex justify-between text-sm">
                    <span className="flex items-center gap-1.5 font-medium text-slate-600">
                      <Banknote className="h-4 w-4 text-emerald-500" />
                      Cash
                    </span>
                    <span className="tabular-nums text-slate-500">
                      {formatCurrency(summary.cashTotal)} · {cashPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${cashPct}%` }}
                      transition={{ duration: 0.4 }}
                      className="h-full rounded-full bg-emerald-500"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm">
                    <span className="flex items-center gap-1.5 font-medium text-slate-600">
                      <CreditCard className="h-4 w-4 text-blue-500" />
                      Card
                    </span>
                    <span className="tabular-nums text-slate-500">
                      {formatCurrency(summary.cardTotal)} · {cardPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${cardPct}%` }}
                      transition={{ duration: 0.4 }}
                      className="h-full rounded-full bg-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm">
                    <span className="flex items-center gap-1.5 font-medium text-slate-600">
                      <QrCode className="h-4 w-4 text-violet-500" />
                      QRIS
                    </span>
                    <span className="tabular-nums text-slate-500">
                      {formatCurrency(summary.qrisTotal)} ·{" "}
                      {qrisPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${qrisPct}%` }}
                      transition={{ duration: 0.4 }}
                      className="h-full rounded-full bg-violet-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Product performance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800">
                Product performance
              </h2>
              {summary.productStats.length === 0 ? (
                <p className="mt-3 text-sm text-slate-400">
                  No sales in this period yet.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <th className="pb-2 pr-4">Product</th>
                        <th className="pb-2 pr-4 text-right">Qty sold</th>
                        <th className="pb-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {summary.productStats.map((product) => (
                        <tr key={product.name}>
                          <td className="py-2.5 pr-4 font-medium text-slate-700">
                            {product.name}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums text-slate-500">
                            {product.qty}
                          </td>
                          <td className="py-2.5 text-right font-semibold tabular-nums text-slate-900">
                            {formatCurrency(product.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
