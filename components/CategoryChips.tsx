"use client";

import { CATEGORIES } from "@/data/store-data";
import { usePosStore } from "@/store/usePosStore";
import { cn } from "@/lib/utils";

const CHIPS = [{ id: "all", label: "All" }, ...CATEGORIES];

export default function CategoryChips() {
  const activeId = usePosStore((s) => s.categoryId);
  const setCategoryId = usePosStore((s) => s.setCategoryId);

  return (
    <div className="scrollbar-hide -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      {CHIPS.map((chip) => (
        <button
          key={chip.id}
          onClick={() => setCategoryId(chip.id)}
          className={cn(
            "flex shrink-0 items-center rounded-full px-4 py-1.5 text-sm font-medium transition-all",
            activeId === chip.id
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900",
          )}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
