"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  Copy,
  Hash,
  Loader2,
  Printer,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { CUSTOMERS } from "@/data/store-data";
import { cartTotals, usePosStore } from "@/store/usePosStore";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useAuthStore } from "@/store/useAuthStore";
import { useOrderStore, type Order } from "@/store/useOrderStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { currentOpenShift, useShiftStore } from "@/store/useShiftStore";
import { formatCurrency, dueRounded } from "@/lib/format";
import { printOrderReceipt } from "@/lib/receipt";
import CartItem from "./CartItem";
import CartSummary from "./CartSummary";
import CashDialog from "./CashDialog";
import QrisDialog from "./QrisDialog";
import OpenShiftDialog from "@/components/shift/OpenShiftDialog";

/**
 * Right panel: current order / cart.
 * - Header: customer select + order id
 * - Scrollable list of items with quantity controls
 * - Sticky bottom: totals + Charge button (see CartSummary)
 */
export default function OrderPanel({
  onClose,
}: {
  onClose?: () => void; // only provided in the mobile drawer
}) {
  const cart = usePosStore((s) => s.cart);
  const customerId = usePosStore((s) => s.customerId);
  const setCustomerId = usePosStore((s) => s.setCustomerId);
  const orderId = usePosStore((s) => s.orderId);
  const discountPct = usePosStore((s) => s.discountPct);
  const paymentMethod = usePosStore((s) => s.paymentMethod);
  const clearCart = usePosStore((s) => s.clearCart);
  const checkout = usePosStore((s) => s.checkout);

  const customer = CUSTOMERS.find((c) => c.id === customerId);
  const products = useInventoryStore((s) => s.products);
  const settings = useSettingsStore((s) => s.settings);
  const itemCount = cart.reduce((n, line) => n + line.qty, 0);

  // The full server order — everything the receipt needs (lines, totals,
  // cashier, timestamp) comes straight from the authoritative response.
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);
  const [charging, setCharging] = useState(false);
  const [chargeError, setChargeError] = useState("");
  // Cash only: the tender dialog is open and waiting for "money received".
  const [cashOpen, setCashOpen] = useState(false);
  // QRIS preview: the QR display is open, waiting for the cashier to confirm.
  const [qrisOpen, setQrisOpen] = useState(false);
  // No shift open yet — the open-shift popup is waiting for a float.
  const [shiftPrompt, setShiftPrompt] = useState(false);

  const totals = cartTotals(cart, discountPct, settings.taxPct / 100);
  // Due floored to the nearest 100 (payment rounding, all methods) so the
  // change comes back round — mirrors the server rule; server stays the
  // authority on the saved figures.
  const due = dueRounded(totals.total);
  const rounding = Math.round((totals.total - due) * 100) / 100;

  /**
   * Create the order. For cash, `amountPaid` is the tendered money — the
   * server validates it against its own total and derives the change.
   * On failure the dialog STAYS OPEN with the tendered amount intact.
   */
  const processCheckout = async (amountPaid?: number) => {
    if (cart.length === 0 || charging) return;
    setCharging(true);
    setChargeError("");

    const currentUser = useAuthStore.getState().user;
    const result = await useOrderStore.getState().placeOrder({
      cashier: currentUser?.name ?? "Cashier",
      customerName: customer?.name ?? "Walk-in Customer",
      lines: cart.map((line) => {
        const product = products.find((p) => p.id === line.productId);
        return {
          productId: line.productId,
          name: product?.name ?? "Unknown product",
          price: product?.price ?? 0,
          qty: line.qty,
        };
      }),
      // The server recomputes the money from prices + this percentage, so the
      // saved order always matches the catalog (never trusts client totals).
      discountPct,
      taxRate: settings.taxPct / 100,
      paymentMethod,
      ...(amountPaid !== undefined ? { amountPaid } : {}),
    });

    setCharging(false);
    if (!result.ok || !result.order) {
      setChargeError(result.error ?? "Checkout failed. Please try again.");
      return;
    }

    checkout();
    setCashOpen(false);
    setQrisOpen(false);
    setReceipt(result.order);
  };

  const handleCharge = async () => {
    if (cart.length === 0 || charging) return;
    // ALL selling runs INSIDE a shift — no open shift → ask for the drawer
    // float first, then the same charge continues automatically. This gates
    // every method (cash, card AND the QRIS preview) the same way.
    if (!currentOpenShift(useShiftStore.getState())) {
      await useShiftStore.getState().hydrate({ silent: true });
      if (!currentOpenShift(useShiftStore.getState())) {
        setShiftPrompt(true);
        return;
      }
    }
    // QRIS (Iteration 16) is a FRONTEND-ONLY preview: no money moves and no
    // order is saved — it just shows the QR screen (still shift-gated above).
    if (paymentMethod === "qris") {
      setChargeError("");
      setQrisOpen(true);
      return;
    }
    // Cash stops at the tender dialog; card charges straight through.
    if (paymentMethod === "cash" && !cashOpen) {
      setChargeError("");
      setCashOpen(true);
      return;
    }
    await processCheckout();
  };

  const handleCashConfirm = (amountPaid: number) => {
    void processCheckout(amountPaid);
  };

  const handleCashCancel = () => {
    if (charging) return;
    setCashOpen(false);
    setChargeError("");
  };

  /**
   * QRIS confirmed by the cashier (they verified the customer's payment) —
   * create the REAL order through the normal checkout path. `amountPaid` is
   * omitted: QRIS is a non-cash method, the server sets paid = total, change 0.
   */
  const handleQrisConfirm = () => {
    void processCheckout();
  };

  const handleQrisCancel = () => {
    if (charging) return;
    setQrisOpen(false);
    setChargeError("");
  };

  const copyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(orderId);
    } catch {
      /* clipboard unavailable (e.g. insecure context) — ignore */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="relative flex h-full flex-col bg-white">
      {/* Panel header */}
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Current Order
          </h2>
          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              <Hash className="h-3 w-3" />
              {orderId}
            </span>
            <button
              onClick={copyOrderId}
              title="Copy order ID"
              className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              {copied ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            {onClose && (
              <button
                onClick={onClose}
                aria-label="Close cart"
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Customer select */}
        <div className="relative mt-3">
          <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            aria-label="Select customer"
            className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm font-medium text-slate-700 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10"
          >
            {CUSTOMERS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.phone ? ` · ${c.phone}` : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      {/* Items list */}
      <div className="scrollbar-slim flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {cart.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-100 text-slate-300">
              <ShoppingCart className="h-8 w-8" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-600">
                Cart is empty
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Search or tap products to add them.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-1 flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {itemCount} item{itemCount === 1 ? "" : "s"}
              </span>
              <button
                onClick={clearCart}
                className="text-xs font-medium text-slate-400 transition hover:text-red-500"
              >
                Clear all
              </button>
            </div>
            <AnimatePresence initial={false}>
              {cart.map((line) => {
                const product = products.find((p) => p.id === line.productId);
                if (!product) return null;
                return (
                  <CartItem key={line.productId} product={product} qty={line.qty} />
                );
              })}
            </AnimatePresence>
          </>
        )}
      </div>

      {/* Sticky bottom summary (flexbox keeps it pinned) */}
      <CartSummary onCharge={handleCharge} charging={charging} error={chargeError} />

      {/* Cash tender dialog — money received & change (cash method only) */}
      <AnimatePresence>
        {cashOpen && !receipt && (
          <CashDialog
            total={due}
            rounding={rounding}
            charging={charging}
            error={chargeError}
            onConfirm={handleCashConfirm}
            onCancel={handleCashCancel}
          />
        )}
      </AnimatePresence>

      {/* No open shift → open one before any money moves */}
      <AnimatePresence>
        {shiftPrompt && !receipt && (
          <OpenShiftDialog
            onOpened={() => {
              setShiftPrompt(false);
              void handleCharge();
            }}
            onCancel={() => setShiftPrompt(false)}
          />
        )}
      </AnimatePresence>

      {/* QRIS dialog — shows the QR, then creates the real order on confirm */}
      <AnimatePresence>
        {qrisOpen && !receipt && (
          <QrisDialog
            total={due}
            rounding={rounding}
            merchantName={settings.storeName}
            charging={charging}
            error={chargeError}
            onConfirm={handleQrisConfirm}
            onCancel={handleQrisCancel}
          />
        )}
      </AnimatePresence>

      {/* Success / receipt overlay */}
      <AnimatePresence>
        {receipt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-5 bg-white/95 px-8 text-center backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className="grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600"
            >
              <CheckCircle2 className="h-10 w-10" />
            </motion.div>
            <div>
              <p className="text-lg font-bold text-slate-900">
                Payment successful
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {formatCurrency(receipt.total)} · {receipt.customerName}
              </p>
              {receipt.paymentMethod === "cash" && (
                <p className="mt-2 inline-flex flex-col items-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
                    Change
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-emerald-700">
                    {formatCurrency(receipt.change)}
                  </span>
                </p>
              )}
              {receipt.discount > 0 && (
                <p className="mt-1 text-xs font-medium text-emerald-600">
                  Discount{" "}
                  {Math.round((receipt.discount / receipt.subtotal) * 100)}%
                  applied — −{formatCurrency(receipt.discount)}
                </p>
              )}
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                <Hash className="h-3 w-3" />
                {receipt.id}
              </p>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                onClick={() => printOrderReceipt(receipt, settings)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                Print receipt
              </button>
              <button
                onClick={() => setReceipt(null)}
                className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700"
              >
                New order
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
