"use client";

import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import type { Product } from "@/lib/types";
import { usePosStore } from "@/store/usePosStore";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Product card. The "image" is a deterministic gradient tile with an emoji —
 * replace it with <img src={product.image}> once you have real assets.
 */
export default function ProductCard({ product }: { product: Product }) {
  const addToCart = usePosStore((s) => s.addToCart);
  const qtyInCart = usePosStore((s) => s.qtyInCart(product.id));

  const outOfStock = product.stock === 0;
  const maxed = qtyInCart >= product.stock;
  const lowStock = !outOfStock && product.stock <= 5;

  return (
    <motion.button
      // No `layout` prop: with 18+ cards, Framer would measure the whole grid
      // on every re-render (cart updates), which made the POS feel heavy.
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.15 }}
      whileTap={outOfStock ? undefined : { scale: 0.97 }}
      onClick={() => addToCart(product.id)}
      disabled={outOfStock}
      title={outOfStock ? "Out of stock" : `Add ${product.name} to order`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-shadow",
        "hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600/20",
        outOfStock && "cursor-not-allowed opacity-60",
      )}
    >
      {/* Placeholder image */}
      <div
        className="relative grid aspect-[4/3] place-items-center rounded-xl text-5xl"
        style={{
          background: `linear-gradient(135deg, hsl(${product.hue} 80% 95%) 0%, hsl(${product.hue} 70% 88%) 100%)`,
        }}
      >
        <span className="drop-shadow-sm transition-transform duration-200 group-hover:scale-110">
          {product.emoji}
        </span>

        {/* Stock badge */}
        <span
          className={cn(
            "absolute right-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold",
            outOfStock
              ? "bg-red-100 text-red-700"
              : lowStock
                ? "bg-amber-100 text-amber-700"
                : "bg-emerald-100 text-emerald-700",
          )}
        >
          {outOfStock ? "Out of stock" : `${product.stock} in stock`}
        </span>

        {/* Already-in-cart badge */}
        {qtyInCart > 0 && !outOfStock && (
          <span className="absolute left-2 top-2 rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
            ×{qtyInCart}
          </span>
        )}
      </div>

      {/* Name + price + add button */}
      <div className="flex items-start justify-between gap-2 pt-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-800">
            {product.name}
          </p>
          <p className="mt-0.5 text-sm font-bold text-blue-600">
            {formatCurrency(product.price)}
          </p>
        </div>
        <span
          className={cn(
            "grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors",
            outOfStock || maxed
              ? "bg-slate-100 text-slate-300"
              : "bg-blue-600 text-white group-hover:bg-blue-700",
          )}
        >
          <Plus className="h-4 w-4" />
        </span>
      </div>
    </motion.button>
  );
}
