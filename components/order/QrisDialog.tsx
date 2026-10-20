"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, QrCode, RotateCcw, TriangleAlert, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { formatCurrency } from "@/lib/format";

/** Seconds on the clock when a fresh QR is shown (QRIS codes look like they expire). */
const QR_TTL_SECONDS = 5 * 60;

/**
 * QRIS payment overlay — opened by Charge when the payment method is QRIS.
 *
 * The cashier shows the QR to the customer, waits for them to pay in their
 * e-wallet / mobile-banking app, then taps "Payment confirmed". That button
 * creates the REAL order through the normal checkout path (stock decremented
 * server-side, counted into the shift) — it is a manual confirmation, not a
 * payment-gateway callback, so this dialog never claims the payment itself.
 * When a gateway lands later, the same confirm becomes a server-verified
 * webhook instead of a tap.
 *
 * Mirrors CashDialog: a centered PORTAL popup with a loading state while the
 * order is being saved and an inline error (dialog stays open) on failure.
 */
export default function QrisDialog({
  total,
  rounding = 0,
  merchantName,
  charging = false,
  error = "",
  onConfirm,
  onCancel,
}: {
  /** Amount DUE — already floored to the nearest 100 (payment rounding). */
  total: number;
  /** Rupiah taken off the exact total by rounding (0 = none). */
  rounding?: number;
  /** Store name shown as the merchant. */
  merchantName: string;
  /** True while the order is being saved (button shows a spinner). */
  charging?: boolean;
  /** Order save failure — shown inline, dialog stays open (never silent). */
  error?: string;
  /** Cashier confirmed the payment — create the order. */
  onConfirm: () => void;
  /** Back out before confirming. */
  onCancel: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(QR_TTL_SECONDS);
  const expired = secondsLeft <= 0;

  // Live countdown. Pauses at 0 (expired) — a fresh QR can be regenerated.
  // Purely visual while the flow is confirm-driven; it never blocks a save
  // that is already in flight.
  useEffect(() => {
    if (expired || charging) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [expired, charging]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  // MOCK QRIS payload — a real dynamic QRIS (EMVCo) string comes from the
  // payment gateway in a later iteration. This is clearly a placeholder.
  const payload = `QRIS|${merchantName}|${Math.round(total)}`;

  const canConfirm = !expired && !charging;

  const popup = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="QRIS payment"
      onClick={charging ? undefined : onCancel}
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
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-800">QRIS payment</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {merchantName} · show this code to the customer.
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            disabled={charging}
            aria-label="Cancel QRIS payment"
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
            <p className="mt-1 text-xs font-medium text-slate-500">
              Rounding −{formatCurrency(rounding)} (exact{" "}
              {formatCurrency(total + rounding)})
            </p>
          )}
        </div>

        {/* QR code */}
        <div className="relative grid place-items-center rounded-2xl border border-slate-200 bg-white p-4">
          <div className={expired ? "opacity-30 transition-opacity" : "transition-opacity"}>
            <QRCodeSVG
              value={payload}
              size={192}
              bgColor="#ffffff"
              fgColor="#0f172a"
              level="M"
            />
          </div>
          {expired && (
            <div className="absolute inset-0 grid place-items-center">
              <div className="rounded-xl bg-slate-900/80 px-3 py-2 text-xs font-bold text-white">
                QR expired
              </div>
            </div>
          )}
        </div>

        {/* Expiry countdown */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-xs font-semibold text-slate-500">
            {expired ? "This code has expired." : "Expires in"}
          </span>
          {expired ? (
            <button
              type="button"
              onClick={() => setSecondsLeft(QR_TTL_SECONDS)}
              disabled={charging}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New code
            </button>
          ) : (
            <span className="text-sm font-bold tabular-nums text-slate-900">
              {mm}:{ss}
            </span>
          )}
        </div>

        {/* Instruction */}
        <p className="text-center text-xs text-slate-400">
          Scan with your e-wallet or mobile banking app, then confirm below.
        </p>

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
            onClick={() => canConfirm && onConfirm()}
            disabled={!canConfirm}
            className={
              "flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-bold text-white transition " +
              (canConfirm
                ? "bg-emerald-500 shadow-lg shadow-emerald-500/30 hover:bg-emerald-600"
                : "cursor-not-allowed bg-slate-200 text-slate-400")
            }
          >
            {charging ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {charging ? "Processing..." : "Payment confirmed"}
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
