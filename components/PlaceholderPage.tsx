"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

/**
 * Placeholder for the non-POS modules (Dashboard, Inventory, etc.).
 * Swap this with the real page content when those modules are built.
 */
export default function PlaceholderPage({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex max-w-sm flex-col items-center gap-4 rounded-3xl border border-dashed border-slate-200 bg-white px-10 py-12 text-center shadow-sm"
      >
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-blue-50 text-blue-600">
          <Icon className="h-8 w-8" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
          Coming soon
        </span>
      </motion.div>
    </div>
  );
}
