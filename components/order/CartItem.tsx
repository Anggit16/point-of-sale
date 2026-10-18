"use client";

import { motion } from "framer-motion";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { Product } from "@/lib/types";
import { usePosStore } from "@/store/usePosStore";
import { formatCurrency } from "@/lib/format";

export default function CartItem({
  product,
  qty,
}: {
  product: Product;
  qty: number;
}) {
  const increment = usePosStore((s) => s.increment);
  const decrement = usePosStore((s) => s.decrement);
  const removeLine = usePosStore((s) => s.removeLine);
  const maxed = qty >= product.stock;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.18 }}
      className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-2.5"
    >
      {/* Placeholder thumbnail */}
      <div
        className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-xl"
        style={{
          background: `linear-gradient(135deg, hsl(${product.hue} 80% 95%), hsl(${product.hue} 70% 88%))`,
        }}
      >
        {product.emoji}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-800">
          {product.name}
        </p>
        <p className="text-xs text-slate-400">
          {formatCurrency(product.price)} each
        </p>
      </div>

      {/* Quantity stepper */}
      <div className="flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 p-0.5">
        <button
          onClick={() => decrement(product.id)}
          aria-label="Decrease quantity"
          className="grid h-6 w-6 place-items-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-6 text-center text-sm font-bold tabular-nums text-slate-800">
          {qty}
        </span>
        <button
          onClick={() => increment(product.id)}
          disabled={maxed}
          aria-label="Increase quantity"
          className="grid h-6 w-6 place-items-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900 disabled:opacity-30"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Line total + remove */}
      <div className="w-14 shrink-0 text-right">
        <p className="text-sm font-bold tabular-nums text-slate-900">
          {formatCurrency(product.price * qty)}
        </p>
        <button
          onClick={() => removeLine(product.id)}
          aria-label={`Remove ${product.name}`}
          className="mt-0.5 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-red-500"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  );
}
