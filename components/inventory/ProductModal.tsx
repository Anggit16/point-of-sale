"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { CATEGORIES } from "@/data/store-data";
import { useInventoryStore } from "@/store/useInventoryStore";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

const EMOJI_CHOICES = [
  "🍕", "🍔", "🥗", "🥪", "🍣", "🍝",
  "☕", "🧃", "💧", "🥤", "🍵", "🧋",
  "🍟", "🍫", "🥜", "🥐", "🍰", "🍜",
];

export default function ProductModal({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const addProduct = useInventoryStore((s) => s.addProduct);
  const updateProduct = useInventoryStore((s) => s.updateProduct);
  const editing = product !== null;

  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [stock, setStock] = useState(product ? String(product.stock) : "");
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "food");
  const [emoji, setEmoji] = useState(product?.emoji ?? "🍕");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const input = { name, price: Number(price), stock: Number(stock), categoryId, emoji };
    const result = editing
      ? await updateProduct(product.id, input)
      : await addProduct(input);
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? "Failed to save product");
      return;
    }
    onClose();
  };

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
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {editing ? "Edit product" : "Add product"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {editing ? `Update "${product.name}"` : "Add a new product to the catalog"}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
              Icon
            </label>
            <div className="grid grid-cols-9 gap-1.5">
              {EMOJI_CHOICES.map((choice) => (
                <button
                  type="button"
                  key={choice}
                  onClick={() => setEmoji(choice)}
                  disabled={loading}
                  className={cn(
                    "grid h-8 place-items-center rounded-lg text-lg transition disabled:opacity-50",
                    emoji === choice
                      ? "bg-blue-50 ring-2 ring-blue-600"
                      : "bg-slate-50 hover:bg-slate-100",
                  )}
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
              Product name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Margherita Pizza"
              disabled={loading}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                Price
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                disabled={loading}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                Stock
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="0"
                disabled={loading}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
              Category
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => setCategoryId(category.id)}
                  disabled={loading}
                  className={cn(
                    "rounded-xl border px-2 py-2 text-sm font-medium transition disabled:opacity-50",
                    categoryId === category.id
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300",
                  )}
                >
                  {category.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Saving..." : editing ? "Save changes" : "Add product"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
