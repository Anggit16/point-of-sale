"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Loader2, Wallet, X } from "lucide-react";
import { useShiftStore } from "@/store/useShiftStore";
import { formatCurrency } from "@/lib/format";

/** Suggested opening floats (whole Rupiah). */
const CHIPS = [0, 100_000, 200_000, 500_000];

/**
 * Open-shift popup — the drawer count BEFORE the first sale. Shown by the
 * Shift page and by the POS whenever someone tries to charge without an
 * open shift (money must never move outside a shift).
 * Portal to <body>: a true centered popup over panel or drawer alike.
 */
export default function OpenShiftDialog({
  onOpened,
  onCancel,
}: {
  onOpened: () => void;
  onCancel: () => void;
}) {
  const [float, setFloat] = useState("");
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const value = Number(float);
  const valid = float.trim() !== "" && Number.isFinite(value) && value >= 0;

  const handleOpen = async () => {
    if (!valid || opening) return;
    setOpening(true);
    setError(null);
    const result = await useShiftStore.getState().openShift(value);
    setOpening(false);
    if (!result.ok) {
      setError(result.error ?? "Failed to open the shift.");
      return;
    }
    onOpened();
  };

  const popup = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Open shift"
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
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Open shift</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Count the cash drawer before the first sale.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={opening}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Opening float */}
        <div>
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Opening float (Rp)
          </label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            autoFocus
            value={float}
            onChange={(e) => setFloat(e.target.value)}
            placeholder="0"
            disabled={opening}
            className="mt-1.5 h-12 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 text-lg font-bold tabular-nums text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={opening}
                onClick={() => setFloat(String(chip))}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                  float === String(chip)
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600"
                }`}
              >
                {formatCurrency(chip)}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
            {error}
          </p>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleOpen}
            disabled={!valid || opening}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700 disabled:opacity-50"
          >
            {opening ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Wallet className="h-4 w-4" />
            )}
            {opening ? "Opening…" : "Open shift"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={opening}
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
