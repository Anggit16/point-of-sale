"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { Banknote, CreditCard, Loader2, QrCode } from "lucide-react";
import { cartTotals, usePosStore } from "@/store/usePosStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { formatCurrency, dueRounded } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAYMENT_METHODS = [
  { id: "card", label: "Card", icon: CreditCard },
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "qris", label: "QRIS", icon: QrCode },
] as const;

/**
 * Sticky bottom section of the order panel: payment method,
 * money breakdown and the big Charge button.
 */
export default function CartSummary({
  onCharge,
  charging = false,
  error = "",
}: {
  onCharge: () => Promise<void>;
  charging?: boolean;
  error?: string;
}) {
  const cart = usePosStore((s) => s.cart);
  const discountPct = usePosStore((s) => s.discountPct);
  const paymentMethod = usePosStore((s) => s.paymentMethod);
  const setDiscountPct = usePosStore((s) => s.setDiscountPct);
  const setPaymentMethod = usePosStore((s) => s.setPaymentMethod);
  const settings = useSettingsStore((s) => s.settings);
  const discountEnabled = settings.discountEnabled;
  const discountPresets = settings.discountPresets;

  // The discount is ADMIN-managed: keep the selected value valid. If discounts
  // are turned off (or the chosen preset was removed), fall back to "None" so
  // the POS never holds a rate the server would reject.
  useEffect(() => {
    if (!discountEnabled && discountPct !== 0) {
      setDiscountPct(0);
    } else if (
      discountEnabled &&
      discountPct !== 0 &&
      !discountPresets.includes(discountPct)
    ) {
      setDiscountPct(0);
    }
  }, [discountEnabled, discountPresets, discountPct, setDiscountPct]);

  const totals = cartTotals(cart, discountPct, settings.taxPct / 100);
  // What the cashier actually charges: every due is floored to the nearest
  // 100 (payment rounding) so change comes back round — cash and card alike.
  const due = dueRounded(totals.total);
  const rounding = Math.round((totals.total - due) * 100) / 100;
  const isEmpty = cart.length === 0;

  return (
    <div className="border-t border-slate-200 bg-white px-5 py-4">
      {/* Payment method toggle */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {PAYMENT_METHODS.map((method) => (
          <button
            key={method.id}
            onClick={() => setPaymentMethod(method.id)}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition",
              paymentMethod === method.id
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-500 hover:border-slate-300",
            )}
          >
            <method.icon className="h-4 w-4" />
            {method.label}
          </button>
        ))}
      </div>

      {/* Money breakdown */}
      <div className="space-y-2 text-sm">
        <div className="flex justify-between text-slate-500">
          <span>Subtotal</span>
          <span className="font-medium tabular-nums text-slate-700">
            {formatCurrency(totals.subtotal)}
          </span>
        </div>
        <div className="flex justify-between text-slate-500">
          <span>Tax ({settings.taxPct}%)</span>
          <span className="font-medium tabular-nums text-slate-700">
            {formatCurrency(totals.tax)}
          </span>
        </div>
        {discountEnabled && (
          <div className="flex items-start justify-between gap-3 text-slate-500">
            <span className="pt-1">Discount</span>
            <div className="flex flex-col items-end gap-1.5">
              {totals.discount > 0 && (
                <span className="tabular-nums text-slate-400">
                  −{formatCurrency(totals.discount)}
                </span>
              )}
              {/* Preset picker — a cashier can only choose an admin-defined rate. */}
              <div className="flex flex-wrap justify-end gap-1">
                {[0, ...discountPresets].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountPct(pct)}
                    className={cn(
                      "rounded-lg border px-2 py-1 text-xs font-semibold transition",
                      discountPct === pct
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600",
                    )}
                  >
                    {pct === 0 ? "None" : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="my-3 border-t border-dashed border-slate-200" />

        <div className="flex items-end justify-between">
          <span className="text-sm font-medium text-slate-500">
            {rounding > 0 ? "Total due" : "Total"}
          </span>
          <motion.span
            key={due.toFixed(2)}
            initial={{ scale: 1.06 }}
            animate={{ scale: 1 }}
            className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-900"
          >
            {formatCurrency(due)}
          </motion.span>
        </div>
        {rounding > 0 && (
          <p className="-mt-1 text-right text-xs font-medium text-slate-400">
            Rounding −{formatCurrency(rounding)} (exact{" "}
            {formatCurrency(totals.total)})
          </p>
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Charge button */}
      <motion.button
        whileTap={isEmpty || charging ? undefined : { scale: 0.98 }}
        onClick={() => {
          if (!isEmpty && !charging) onCharge();
        }}
        disabled={isEmpty || charging}
        className={cn(
          "mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-bold text-white transition",
          isEmpty || charging
            ? "cursor-not-allowed bg-slate-200 text-slate-400"
            : "bg-emerald-500 shadow-lg shadow-emerald-500/30 hover:bg-emerald-600",
        )}
      >
        {charging ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : paymentMethod === "cash" ? (
          <Banknote className="h-5 w-5" />
        ) : paymentMethod === "qris" ? (
          <QrCode className="h-5 w-5" />
        ) : (
          <CreditCard className="h-5 w-5" />
        )}
        {charging ? "Processing..." : `Charge ${formatCurrency(due)}`}
      </motion.button>
    </div>
  );
}
