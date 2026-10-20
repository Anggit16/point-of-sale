"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Ban,
  Banknote,
  CreditCard,
  Hash,
  Loader2,
  Printer,
  QrCode,
  User,
} from "lucide-react";
import type { Order } from "@/store/useOrderStore";
import { useOrderStore } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { formatCurrency } from "@/lib/format";
import { printOrderReceipt } from "@/lib/receipt";
import { cn } from "@/lib/utils";

/**
 * Order detail modal — shows the full receipt of a completed order.
 * Cashiers and admins can also VOID the transaction here: the row is kept
 * as an audit trail while the server restores the stock. Two-step confirm,
 * so one accidental tap never cancels a sale.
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
  const voidOrder = useOrderStore((s) => s.voidOrder);
  const [confirming, setConfirming] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  const isVoid = order.status === "void";
  // Void is open to cashiers too (the API allows any signed-in user); the
  // two-step confirm keeps an accidental tap from ever cancelling a sale.
  const canVoid = !isVoid;

  const handleVoid = async () => {
    setVoiding(true);
    setVoidError(null);
    const result = await voidOrder(order.id);
    setVoiding(false);
    if (!result.ok) {
      setVoidError(result.error ?? "Void failed — the order was NOT changed.");
      return;
    }
    setConfirming(false);
    // The parent derives the order from the refreshed store, so the modal
    // now shows the voided state (banner, restored stock) by itself.
  };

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
          <div className="flex items-center gap-1.5">
            {isVoid && (
              <span className="flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-red-600">
                <Ban className="h-3 w-3" />
                Void
              </span>
            )}
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                order.paymentMethod === "qris"
                  ? "bg-violet-50 text-violet-700"
                  : order.paymentMethod === "card"
                    ? "bg-blue-50 text-blue-700"
                    : "bg-emerald-50 text-emerald-700",
              )}
            >
              {order.paymentMethod === "qris" ? (
                <QrCode className="h-3 w-3" />
              ) : order.paymentMethod === "card" ? (
                <CreditCard className="h-3 w-3" />
              ) : (
                <Banknote className="h-3 w-3" />
              )}
              {order.paymentMethod === "qris"
                ? "QRIS"
                : order.paymentMethod === "card"
                  ? "Card"
                  : "Cash"}
            </span>
          </div>
        </div>

        {/* Void banner — who cancelled it, and that the stock came back */}
        {isVoid && (
          <div className="border-b border-red-100 bg-red-50 px-5 py-2.5">
            <p className="text-xs font-semibold text-red-700">
              Cancelled
              {order.voidedByName ? ` by ${order.voidedByName}` : ""}
              {order.voidedAt
                ? ` · ${new Date(order.voidedAt).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : ""}
            </p>
            <p className="mt-0.5 text-xs text-red-500">
              Stock has been restored — this order no longer counts as revenue.
            </p>
          </div>
        )}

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
        <div className="space-y-2 border-t border-slate-100 px-5 py-3">
          {voidError && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {voidError}
            </p>
          )}
          {canVoid && confirming && (
            <div className="flex gap-2">
              <button
                onClick={handleVoid}
                disabled={voiding}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {voiding ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Ban className="h-4 w-4" />
                )}
                {voiding ? "Voiding…" : "Confirm void"}
              </button>
              <button
                onClick={() => {
                  setConfirming(false);
                  setVoidError(null);
                }}
                disabled={voiding}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Keep order
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => printOrderReceipt(order, settings)}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700"
            >
              <Printer className="h-4 w-4" />
              Print receipt
            </button>
            {canVoid && !confirming && (
              <button
                onClick={() => setConfirming(true)}
                title="Cancel this transaction and restore its stock"
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 text-sm font-bold text-red-600 transition hover:bg-red-50"
              >
                <Ban className="h-4 w-4" />
                Void
              </button>
            )}
            <button
              onClick={onClose}
              className="h-10 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
