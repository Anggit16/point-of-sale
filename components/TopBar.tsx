"use client";

import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { usePosStore } from "@/store/usePosStore";
import CategoryChips from "./CategoryChips";

export default function TopBar() {
  const query = usePosStore((s) => s.query);
  const setQuery = usePosStore((s) => s.setQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  // Press "/" anywhere to jump to search (barcode-friendly).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing =
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement;
      if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-gray-50/90 px-4 pb-3 pt-4 backdrop-blur sm:px-6">
      {/* Search */}
      <div className="relative max-w-3xl">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search barcode or product name…"
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-600/10"
        />
        {query ? (
          <button
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-400 sm:block">
            /
          </kbd>
        )}
      </div>

      {/* Category chips */}
      <CategoryChips />
    </header>
  );
}
