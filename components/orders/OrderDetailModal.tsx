"use client";

import { motion } from "framer-motion";
import { Banknote, CreditCard, Hash, Printer, User } from "lucide-react";
import type { Order } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { formatCurrency } from "@/lib/format";
import { printOrderReceipt } from "@/lib/receipt";
import { cn } from "@/lib/utils";

/**
 * Order detail modal — shows the full receipt of a completed order.
 */
export default function OrderDetailModal({
  order,
  onClose,
}: {
  order: Order;
  onClose: () => void;
}) {
  const itemCount = order.lines.reduce((n, l) => n + l.qty, 0);
  const settings = useSettingsStore((s) => s.settings);
  // Payment rounding, derived — legacy orders show 0 so the row stays hidden.
  const rounding =
    Math.round(
      (order.subtotal - order.discount + order.tax - order.total) * 100,
    ) / 100;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <p className="flex items-center gap-1.5 text-base font-bold text-slate-900">
              <Hash className="h-4 w-4 text-slate-400" />
              {order.id}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {new Date(order.createdAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
              order.paymentMethod === "card"
                ? "bg-blue-50 text-blue-700"
                : "bg-emerald-50 text-emerald-700",
            )}
          >
            {order.paymentMethod === "card" ? (
              <CreditCard className="h-3 w-3" />
            ) : (
              <Banknote className="h-3 w-3" />
            )}
            {order.paymentMethod === "card" ? "Card" : "Cash"}
          </span>
        </div>

        {/* Lines */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          <ul className="divide-y divide-slate-50">
            {order.lines.map((line, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-bold tabular-nums text-slate-500">
                  {line.qty}×
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {line.name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatCurrency(line.price)} each
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-slate-700">
                  {formatCurrency(line.price * line.qty)}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer */}
        <div className="space-y-1.5 border-t border-slate-100 px-5 py-4 text-sm">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal</span>
            <span className="tabular-nums text-slate-700">
              {formatCurrency(order.subtotal)}
            </span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-slate-500">
              <span>Discount</span>
              <span className="tabular-nums text-slate-700">
                −{formatCurrency(order.discount)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-slate-500">
            <span>Tax ({Math.round((order.taxRate ?? 0.1) * 100)}%)</span>
            <span className="tabular-nums text-slate-700">
              {formatCurrency(order.tax)}
            </span>
          </div>
          {rounding > 0 && (
            <div className="flex justify-between text-slate-400">
              <span>Round down</span>
              <span className="tabular-nums">
                −{formatCurrency(rounding)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-dashed border-slate-200 pt-2 text-base font-extrabold text-slate-900">
            <span>Total</span>
            <span className="tabular-nums">{formatCurrency(order.total)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Paid</span>
            <span className="tabular-nums text-slate-700">
              {formatCurrency(order.amountPaid ?? order.total)}
            </span>
          </div>
          {(order.change ?? 0) > 0 && (
            <div className="flex justify-between font-semibold text-emerald-600">
              <span>Change</span>
              <span className="tabular-nums">{formatCurrency(order.change)}</span>
            </div>
          )}
          <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <User className="h-3 w-3" />
              {order.cashier}
            </span>
            <span>{itemCount} item{itemCount === 1 ? "" : "s"}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 border-t border-slate-100 px-5 py-3">
          <button
            onClick={() => printOrderReceipt(order, settings)}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700"
          >
            <Printer className="h-4 w-4" />
            Print receipt
          </button>
          <button
            onClick={onClose}
            className="h-10 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
