"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Banknote, Loader2, TriangleAlert, X } from "lucide-react";
import { formatCurrency } from "@/lib/format";

/**
 * Cash tender overlay — opened by Charge when the payment method is cash.
 *
 * The cashier types the money received (or taps a quick-cash chip), the
 * change updates live, and Confirm only becomes available once the tender
 * covers the total. The server re-validates the amount against its OWN
 * recomputed total, so this dialog is a fast preview, never the authority.
 * Rendered as a CENTERED POPUP (portal to <body>) so it reads cleanly over
 * both the desktop order panel and the mobile bottom drawer.
 */
export default function CashDialog({
  total,
  rounding = 0,
  charging = false,
  error = "",
  onConfirm,
  onCancel,
}: {
  /** Amount DUE — already floored to the nearest 100 (payment rounding). */
  total: number;
  /** Rupiah taken off the exact total by rounding (0 = none). */
  rounding?: number;
  charging?: boolean;
  error?: string;
  onConfirm: (amountPaid: number) => void;
  onCancel: () => void;
}) {
  const [amountInput, setAmountInput] = useState("");

  const amount = Number(amountInput);
  const hasAmount = amountInput.trim() !== "" && Number.isFinite(amount);
  const isEnough = hasAmount && amount >= total;
  const change = isEnough ? amount - total : 0;
  const isShort = hasAmount && !isEnough;

  // Quick cash: exact payment + the first IDR denominations that cover the
  // total. Denominations are strictly GREATER than the total so the "Exact"
  // chip and a denomination can never show the same value twice.
  const quickCash = [20000, 50000, 100000, 200000, 500000]
    .filter((value) => value > total)
    .slice(0, 4);

  // A TRUE popup: portaled to <body> and centered over everything, so it
  // reads cleanly whether the POS panel is the desktop sidebar or the
  // mobile bottom drawer (a transformed ancestor can no longer trap it).
  const popup = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Cash payment"
      onClick={onCancel}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-sm flex-col gap-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
      >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
            <Banknote className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Cash payment</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Enter the money received to calculate the change.
            </p>
          </div>
        </div>
        <button
          onClick={onCancel}
          disabled={charging}
          aria-label="Cancel cash payment"
          className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Total due — payment-rounded to the nearest 100 (see dueRounded) */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Total due
        </p>
        <p className="mt-0.5 text-2xl font-extrabold tabular-nums tracking-tight text-slate-900">
          {formatCurrency(total)}
        </p>
        {rounding > 0 && (
          <p className="mt-1 text-xs font-medium text-slate-400">
            Rounding −{formatCurrency(rounding)} (exact{" "}
            {formatCurrency(total + rounding)})
          </p>
        )}
      </div>

      {/* Quick cash chips */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setAmountInput(String(total))}
          disabled={charging}
          className="rounded-xl border border-blue-600 bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
        >
          Exact {formatCurrency(total)}
        </button>
        {quickCash.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setAmountInput(String(value))}
            disabled={charging}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
          >
            {formatCurrency(value)}
          </button>
        ))}
      </div>

      {/* Money received input */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-500">
          Money received
        </label>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step="any"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          placeholder="0"
          autoFocus
          disabled={charging}
          className="h-12 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 text-lg font-bold tabular-nums text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {isShort && (
          <p className="mt-1.5 text-xs font-medium text-red-600">
            Amount received is less than the total due.
          </p>
        )}
      </div>

      {/* Change — the number the cashier actually reads out loud */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
          Change
        </p>
        <p className="mt-0.5 text-2xl font-extrabold tabular-nums tracking-tight text-emerald-700">
          {isEnough ? formatCurrency(change) : "—"}
        </p>
      </div>

      {/* Server-side failure (e.g. stock race) — never fail silently */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => isEnough && onConfirm(amount)}
          disabled={!isEnough || charging}
          className={
            "flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-bold text-white transition " +
            (isEnough && !charging
              ? "bg-emerald-500 shadow-lg shadow-emerald-500/30 hover:bg-emerald-600"
              : "cursor-not-allowed bg-slate-200 text-slate-400")
          }
        >
          {charging ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Banknote className="h-4 w-4" />
          )}
          {charging ? "Processing..." : "Confirm payment"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={charging}
          className="h-12 rounded-2xl border border-slate-200 px-5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
      </motion.div>
    </motion.div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(popup, document.body);
}
