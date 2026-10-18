"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  Loader2,
  Package,
  PackagePlus,
  PackageSearch,
  PackageX,
  Pencil,
  Trash2,
} from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import ProductModal from "@/components/inventory/ProductModal";
import { CATEGORIES } from "@/data/store-data";
import { LOW_STOCK_THRESHOLD, useInventoryStore } from "@/store/useInventoryStore";
import { usePosStore } from "@/store/usePosStore";
import { formatCurrency } from "@/lib/format";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "all" | "low" | "out";

/**
 * Inventory page (ADMIN ONLY): manage the product catalog —
 * add, edit, delete products and adjust stock levels.
 * Changes are reflected instantly on the POS screen.
 */
export default function InventoryPage() {
  const products = useInventoryStore((s) => s.products);
  const loading = useInventoryStore((s) => s.loading);
  const hydrate = useInventoryStore((s) => s.hydrate);
  const removeProduct = useInventoryStore((s) => s.removeProduct);
  const adjustStock = useInventoryStore((s) => s.adjustStock);
  const cart = usePosStore((s) => s.cart);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const lowCount = products.filter(
    (p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD,
  ).length;
  const outCount = products.filter((p) => p.stock === 0).length;

  const filtered = useMemo(
    () =>
      products.filter((p) =>
        filter === "all"
          ? true
          : filter === "low"
            ? p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD
            : p.stock === 0,
      ),
    [products, filter],
  );

  const openAdd = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const handleDelete = async (target: Product) => {
    setError("");
    if (cart.some((l) => l.productId === target.id)) {
      setError(
        `"${target.name}" is in the current cart — remove it from the cart first.`,
      );
      return;
    }
    const confirmed = window.confirm(
      `Delete product "${target.name}"? This cannot be undone.`,
    );
    if (!confirmed) return;
    const result = await removeProduct(target.id);
    if (!result.ok) setError(result.error ?? "Failed to delete product");
  };

  const filterChips: { id: Filter; label: string }[] = [
    { id: "all", label: `All (${products.length})` },
    { id: "low", label: `Low stock (${lowCount})` },
    { id: "out", label: `Out of stock (${outCount})` },
  ];

  return (
    <AuthGuard roles={["admin"]}>
      <AppShell>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Inventory</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Manage your product catalog and stock levels.
                </p>
              </div>
              <button
                onClick={openAdd}
                className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700 active:scale-[0.98]"
              >
                <PackagePlus className="h-4 w-4" />
                <span className="hidden sm:inline">Add product</span>
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-slate-400">
                  <Package className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Products
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
                  {products.length}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
                <div className="flex items-center gap-2 text-amber-500">
                  <PackageSearch className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Low stock
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-600">
                  {lowCount}
                </p>
              </div>
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
                <div className="flex items-center gap-2 text-red-500">
                  <PackageX className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Out of stock
                  </span>
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-red-600">
                  {outCount}
                </p>
              </div>
            </div>

            {/* Filter chips */}
            <div className="flex gap-2">
              {filterChips.map((chip) => (
                <button
                  key={chip.id}
                  onClick={() => setFilter(chip.id)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                    filter === chip.id
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {/* Product list */}
            {loading && products.length === 0 ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="grid place-items-center rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center">
                <Package className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-600">
                  No products in this view
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Add a product or change the filter.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {filtered.map((product) => {
                  const category = CATEGORIES.find((c) => c.id === product.categoryId);
                  const out = product.stock === 0;
                  const low = !out && product.stock <= LOW_STOCK_THRESHOLD;
                  return (
                    <li
                      key={product.id}
                      className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                    >
                      <div
                        className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl"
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
                          {category?.label ?? product.categoryId}
                        </p>
                      </div>
                      <p className="hidden w-20 shrink-0 text-right text-sm font-bold tabular-nums text-slate-900 sm:block">
                        {formatCurrency(product.price)}
                      </p>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          onClick={() => adjustStock(product.id, -1)}
                          aria-label={`Decrease stock of ${product.name}`}
                          className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                          −
                        </button>
                        <span
                          className={cn(
                            "w-14 rounded-full px-2 py-1 text-center text-xs font-bold tabular-nums",
                            out
                              ? "bg-red-100 text-red-700"
                              : low
                                ? "bg-amber-100 text-amber-700"
                                : "bg-emerald-100 text-emerald-700",
                          )}
                        >
                          {out ? "Out" : product.stock}
                        </span>
                        <button
                          onClick={() => adjustStock(product.id, 1)}
                          aria-label={`Increase stock of ${product.name}`}
                          className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                          +
                        </button>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          onClick={() => {
                            setEditing(product);
                            setModalOpen(true);
                          }}
                          title={`Edit ${product.name}`}
                          aria-label={`Edit ${product.name}`}
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(product)}
                          title={`Delete ${product.name}`}
                          aria-label={`Delete ${product.name}`}
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Add / edit modal */}
        <AnimatePresence>
          {modalOpen && (
            <ProductModal
              product={editing}
              onClose={() => setModalOpen(false)}
            />
          )}
        </AnimatePresence>
      </AppShell>
    </AuthGuard>
  );
}
