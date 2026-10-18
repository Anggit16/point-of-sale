"use client";

import { AnimatePresence } from "framer-motion";
import { Loader2, SearchX } from "lucide-react";
import { useEffect } from "react";
import { useInventoryStore } from "@/store/useInventoryStore";
import { usePosStore } from "@/store/usePosStore";
import ProductCard from "./ProductCard";

export default function ProductGrid() {
  const query = usePosStore((s) => s.query);
  const categoryId = usePosStore((s) => s.categoryId);
  const products = useInventoryStore((s) => s.products);
  const loading = useInventoryStore((s) => s.loading);
  const hydrate = useInventoryStore((s) => s.hydrate);

  // Load products from the API on mount.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const visible = products.filter((p) => {
    const matchesCategory = categoryId === "all" || p.categoryId === categoryId;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  if (loading && products.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
      {visible.length === 0 ? (
        <div className="grid h-full place-items-center">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <SearchX className="h-8 w-8" />
            </div>
            <div>
              <p className="font-semibold text-slate-700">No products found</p>
              <p className="mt-1 text-sm text-slate-400">
                Try a different search or category.
              </p>
            </div>
          </div>
        </div>
      ) : (
        // Plain div (no Framer `layout`): re-flowing the grid on every cart
        // tick was a big part of the POS jank.
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          <AnimatePresence>
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </AnimatePresence>
        </div>
      )}

      <p className="mt-4 text-xs text-slate-400">
        {visible.length} product{visible.length === 1 ? "" : "s"}
      </p>
    </div>
  );
}
