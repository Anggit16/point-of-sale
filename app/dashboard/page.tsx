"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Banknote,
  Loader2,
  Package,
  Receipt,
  ShoppingBag,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import { useOrderStore } from "@/store/useOrderStore";
import { LOW_STOCK_THRESHOLD, useInventoryStore } from "@/store/useInventoryStore";
import { activeOrders } from "@/lib/stats";
import { formatCurrency } from "@/lib/format";

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone: "blue" | "emerald" | "amber" | "slate";
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    slate: "bg-slate-100 text-slate-500",
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </span>
      </div>
      <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

/**
 * Dashboard (ADMIN ONLY) — sales at a glance, computed live from the
 * order history + inventory store (loaded from the API).
 */
export default function DashboardPage() {
  const orders = useOrderStore((s) => s.orders);
  const ordersLoading = useOrderStore((s) => s.loading);
  const hydrateOrders = useOrderStore((s) => s.hydrate);
  const products = useInventoryStore((s) => s.products);
  const hydrateInventory = useInventoryStore((s) => s.hydrate);

  useEffect(() => {
    hydrateOrders();
    hydrateInventory();
  }, [hydrateOrders, hydrateInventory]);

  const loading = ordersLoading && orders.length === 0;

  // Voided orders are history — every money figure below counts only the
  // active sales (the recent list still shows voided rows, clearly tagged).
  const sales = useMemo(() => activeOrders(orders), [orders]);

  // --- Today ---
  const today = new Date().toDateString();
  const todayOrders = sales.filter(
    (o) => new Date(o.createdAt).toDateString() === today,
  );
  const revenueToday = todayOrders.reduce((s, o) => s + o.total, 0);
  const itemsToday = todayOrders.reduce(
    (s, o) => s + o.lines.reduce((n, l) => n + l.qty, 0),
    0,
  );
  const avgToday = todayOrders.length > 0 ? revenueToday / todayOrders.length : 0;

  // --- Last 7 days revenue (bar chart) ---
  const days = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const perDay = days.map((d) => ({
    label: d.toLocaleDateString("en-US", { weekday: "short" }),
    total: sales
      .filter((o) => new Date(o.createdAt).toDateString() === d.toDateString())
      .reduce((s, o) => s + o.total, 0),
  }));
  const maxTotal = Math.max(...perDay.map((d) => d.total), 1);

  // --- Top products by quantity (all time) ---
  const byProduct = new Map<string, number>();
  for (const order of sales)
    for (const line of order.lines)
      byProduct.set(line.name, (byProduct.get(line.name) ?? 0) + line.qty);
  const topProducts = [...byProduct.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxQty = Math.max(...topProducts.map(([, qty]) => qty), 1);

  // --- Stock alerts ---
  const lowStock = products.filter(
    (p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD,
  );
  const outStock = products.filter((p) => p.stock === 0);

  const recent = orders.slice(0, 5);

  if (loading) {
    return (
      <AuthGuard roles={["admin"]}>
        <AppShell>
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          </div>
        </AppShell>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard roles={["admin"]}>
      <AppShell>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {/* Header */}
            <div>
              <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
              <p className="mt-1 text-sm text-slate-500">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </div>

            {/* Today stats */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                icon={Banknote}
                label="Revenue"
                value={formatCurrency(revenueToday)}
                hint="today"
                tone="emerald"
              />
              <StatCard
                icon={Receipt}
                label="Orders"
                value={String(todayOrders.length)}
                hint="today"
                tone="blue"
              />
              <StatCard
                icon={ShoppingBag}
                label="Items sold"
                value={String(itemsToday)}
                hint="today"
                tone="blue"
              />
              <StatCard
                icon={TrendingUp}
                label="Avg. sale"
                value={formatCurrency(avgToday)}
                hint="per transaction"
                tone="slate"
              />
            </div>

            {/* 7-day revenue chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800">
                Revenue — last 7 days
              </h2>
              <div className="mt-4 flex h-36 items-end gap-2">
                {perDay.map((day, i) => (
                  <div
                    key={i}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="text-[10px] font-semibold tabular-nums text-slate-400">
                      {day.total > 0 ? formatCurrency(day.total) : ""}
                    </span>
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{
                        height: `${Math.max((day.total / maxTotal) * 100, day.total > 0 ? 6 : 2)}%`,
                      }}
                      transition={{ duration: 0.4, delay: i * 0.04 }}
                      className={`w-full max-w-10 rounded-t-lg ${
                        i === 6 ? "bg-blue-600" : "bg-blue-200"
                      }`}
                    />
                    <span className="text-[11px] font-medium text-slate-400">
                      {day.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent + top products */}
            <div className="grid gap-5 md:grid-cols-2">
              {/* Recent transactions */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-800">
                  Recent transactions
                </h2>
                {recent.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-400">
                    No transactions yet — complete a checkout on the POS.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {recent.map((order) => (
                      <li
                        key={order.id}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-700">
                            {order.id}
                          </p>
                          <p className="text-xs text-slate-400">
                            {new Date(order.createdAt).toLocaleTimeString(
                              "en-US",
                              { hour: "2-digit", minute: "2-digit" },
                            )}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          {order.status === "void" ? (
                            <span className="text-xs font-bold uppercase tracking-wide text-red-500">
                              Void
                            </span>
                          ) : (
                            <span className="font-bold tabular-nums text-slate-900">
                              {formatCurrency(order.total)}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Top products */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-800">
                  Top products
                </h2>
                {topProducts.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-400">
                    No sales data yet.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {topProducts.map(([name, qty]) => (
                      <li key={name}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="truncate font-medium text-slate-700">
                            {name}
                          </span>
                          <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-400">
                            {qty} sold
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(qty / maxQty) * 100}%` }}
                            transition={{ duration: 0.4 }}
                            className="h-full rounded-full bg-emerald-500"
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Stock alerts */}
            {(lowStock.length > 0 || outStock.length > 0) && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
                <h2 className="flex items-center gap-2 text-sm font-bold text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                  Stock alerts
                </h2>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {outStock.map((p) => (
                    <li key={p.id} className="text-red-600">
                      <span className="font-semibold">{p.name}</span> — out of
                      stock
                    </li>
                  ))}
                  {lowStock.map((p) => (
                    <li key={p.id} className="text-amber-700">
                      <span className="font-semibold">{p.name}</span> — only{" "}
                      {p.stock} left
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Everything healthy */}
            {lowStock.length === 0 && outStock.length === 0 && (
              <section className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-100 text-emerald-600">
                  <Package className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium text-emerald-700">
                  All products are sufficiently stocked.
                </p>
              </section>
            )}
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
