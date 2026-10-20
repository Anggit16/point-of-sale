"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  CreditCard,
  Download,
  Hash,
  Loader2,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
} from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import OrderDetailModal from "@/components/orders/OrderDetailModal";
import { useOrderStore } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { downloadCsv, type CsvRow } from "@/lib/csv";
import { activeOrders } from "@/lib/stats";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Transactions page (admin & cashier) — history of all completed orders.
 * Click an order to see its full receipt.
 */
export default function TransactionsPage() {
  const orders = useOrderStore((s) => s.orders);
  const loading = useOrderStore((s) => s.loading);
  const hydrate = useOrderStore((s) => s.hydrate);
  const settings = useSettingsStore((s) => s.settings);
  const [query, setQuery] = useState("");
  // Only the ID is held — the order itself is derived from the store, so an
  // in-flight void refreshes the open modal automatically (no stale copy).
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = orders.find((o) => o.id === selectedId) ?? null;

  // Load order history from the API on mount.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const filtered = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.id.toLowerCase().includes(query.trim().toLowerCase()) ||
          o.customerName.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [orders, query],
  );

  /**
   * Export the transaction list as CSV. Honours the active search filter, so
   * "search then export" gives exactly the rows on screen. Client-side only.
   */
  const exportTransactions = () => {
    const today = new Date().toISOString().slice(0, 10);
    const rows: CsvRow[] = [
      [settings.storeName],
      [
        "Transaction history",
        query.trim() ? `Filtered by "${query.trim()}"` : "All transactions",
      ],
      ["Currency", "IDR"],
      ["Generated", new Date().toLocaleString()],
      [],
      [
        "Order ID",
        "Date",
        "Customer",
        "Cashier",
        "Items",
        "Subtotal",
        "Discount",
        "Tax",
        "Rounding",
        "Total",
        "Payment",
        "Paid",
        "Change",
        "Status",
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
          // Rounding, negative (−80 = 80 Rupiah floored off the due);
          // legacy orders show 0.
          Math.round(
            (o.total - (o.subtotal - o.discount + o.tax)) * 100,
          ) / 100,
          o.total,
          o.paymentMethod === "qris"
            ? "QRIS"
            : o.paymentMethod === "card"
              ? "Card"
              : "Cash",
          o.amountPaid ?? o.total,
          o.change ?? 0,
          o.status === "void" ? "Void" : "Active",
        ],
      ),
      [],
      [
        "Total",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        // Totals count active sales only — a voided row is history, not money.
        activeOrders(filtered).reduce(
          (sum, o) =>
            sum +
            Math.round((o.total - (o.subtotal - o.discount + o.tax)) * 100) /
              100,
          0,
        ),
        activeOrders(filtered).reduce((sum, o) => sum + o.total, 0),
        "",
        "",
        "",
        "",
      ],
    ];
    downloadCsv(`vendly-transactions-${today}.csv`, rows);
  };

  // "Today" stats (same calendar day) — voided orders never count as sales.
  const today = new Date().toDateString();
  const todayOrders = activeOrders(orders).filter(
    (o) => new Date(new Date(o.createdAt).getTime()).toDateString() === today,
  );
  const revenueToday = todayOrders.reduce((sum, o) => sum + o.total, 0);
  const itemsToday = todayOrders.reduce(
    (sum, o) => sum + o.lines.reduce((n, l) => n + l.qty, 0),
    0,
  );

  return (
    <AuthGuard roles={["admin", "cashier"]}>
      <AppShell>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Transaction history
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Every completed checkout is saved here.
                </p>
              </div>
              {/* Export the (filtered) list as CSV */}
              <button
                onClick={exportTransactions}
                disabled={filtered.length === 0}
                title="Export the visible transactions as CSV"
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
            </div>

            {/* Today stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-slate-400">
                  <Receipt className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Orders today
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
                  {todayOrders.length}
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
                  {itemsToday}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
                <div className="flex items-center gap-2 text-emerald-500">
                  <Banknote className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Revenue
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-600">
                  {formatCurrency(revenueToday)}
                </p>
              </div>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by order ID or customer…"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-600/10"
              />
            </div>

            {/* Order list */}
            {loading && orders.length === 0 ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="grid place-items-center rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center">
                <Receipt className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-600">
                  {orders.length === 0
                    ? "No transactions yet"
                    : "No orders match your search"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {orders.length === 0
                    ? "Complete a checkout on the POS screen to see it here."
                    : "Try a different order ID or customer name."}
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {filtered.map((order) => {
                  const itemCount = order.lines.reduce((n, l) => n + l.qty, 0);
                  return (
                    <li key={order.id}>
                      <button
                        onClick={() => setSelectedId(order.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-slate-300 hover:shadow",
                          order.status === "void" && "opacity-70",
                        )}
                      >
                        <div
                          className={cn(
                            "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                            order.paymentMethod === "qris"
                              ? "bg-violet-50 text-violet-600"
                              : order.paymentMethod === "card"
                                ? "bg-blue-50 text-blue-600"
                                : "bg-emerald-50 text-emerald-600",
                          )}
                        >
                          {order.paymentMethod === "qris" ? (
                            <QrCode className="h-5 w-5" />
                          ) : order.paymentMethod === "card" ? (
                            <CreditCard className="h-5 w-5" />
                          ) : (
                            <Banknote className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                            <Hash className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{order.id}</span>
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {order.customerName} · {order.cashier} ·{" "}
                            {new Date(order.createdAt).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p
                            className={cn(
                              "text-sm font-bold tabular-nums",
                              order.status === "void"
                                ? "text-slate-400 line-through"
                                : "text-slate-900",
                            )}
                          >
                            {formatCurrency(order.total)}
                          </p>
                          <p className="text-xs text-slate-400">
                            {order.status === "void" ? (
                              <span className="font-bold uppercase tracking-wide text-red-500">
                                Void
                              </span>
                            ) : (
                              <>
                                {itemCount} item{itemCount === 1 ? "" : "s"}
                                {order.discount > 0 && (
                                  <span className="font-medium text-emerald-600">
                                    {" · −"}
                                    {formatCurrency(order.discount)}
                                  </span>
                                )}
                              </>
                            )}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Detail modal */}
        <AnimatePresence>
          {selected && (
            <OrderDetailModal
              order={selected}
              onClose={() => setSelectedId(null)}
            />
          )}
        </AnimatePresence>
      </AppShell>
    </AuthGuard>
  );
}
