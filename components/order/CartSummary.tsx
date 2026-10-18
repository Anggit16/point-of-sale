"use client";

import { motion } from "framer-motion";
import { Banknote, CreditCard, Loader2 } from "lucide-react";
import { cartTotals, usePosStore } from "@/store/usePosStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { formatCurrency, dueRounded } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAYMENT_METHODS = [
  { id: "card", label: "Card", icon: CreditCard },
  { id: "cash", label: "Cash", icon: Banknote },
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

  const totals = cartTotals(cart, discountPct, settings.taxPct / 100);
  // What the cashier actually charges: every due is floored to the nearest
  // 100 (payment rounding) so change comes back round — cash and card alike.
  const due = dueRounded(totals.total);
  const rounding = Math.round((totals.total - due) * 100) / 100;
  const isEmpty = cart.length === 0;

  return (
    <div className="border-t border-slate-200 bg-white px-5 py-4">
      {/* Payment method toggle */}
      <div className="mb-4 grid grid-cols-2 gap-2">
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
        <div className="flex items-center justify-between gap-3 text-slate-500">
          <span>Discount</span>
          <div className="flex items-center gap-1.5">
            {totals.discount > 0 && (
              <span className="tabular-nums text-slate-400">
                −{formatCurrency(totals.discount)}
              </span>
            )}
            <div className="relative">
              <input
                type="number"
                min={0}
                max={100}
                value={discountPct}
                onChange={(e) =>
                  setDiscountPct(
                    Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  )
                }
                placeholder="0"
                aria-label="Discount percentage"
                className="h-8 w-20 rounded-lg border border-slate-200 bg-slate-50 pr-7 text-right text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-600/10"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                %
              </span>
            </div>
          </div>
        </div>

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
        ) : (
          <CreditCard className="h-5 w-5" />
        )}
        {charging ? "Processing..." : `Charge ${formatCurrency(due)}`}
      </motion.button>
    </div>
  );
}
