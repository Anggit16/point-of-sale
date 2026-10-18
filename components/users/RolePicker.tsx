"use client";

import type { Role } from "@/store/useAuthStore";
import { cn } from "@/lib/utils";

const ROLE_OPTIONS: { id: Role; label: string; description: string }[] = [
  { id: "cashier", label: "Cashier", description: "POS, customers & reports" },
  { id: "admin", label: "Administrator", description: "Full access" },
];

/** Shared role picker used by the create/edit user forms. */
export default function RolePicker({
  value,
  onChange,
}: {
  value: Role;
  onChange: (role: Role) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {ROLE_OPTIONS.map((option) => (
        <button
          type="button"
          key={option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            "rounded-xl border p-2.5 text-left transition",
            value === option.id
              ? "border-blue-600 bg-blue-50"
              : "border-slate-200 bg-white hover:border-slate-300",
          )}
        >
          <p
            className={cn(
              "text-sm font-semibold",
              value === option.id ? "text-blue-700" : "text-slate-700",
            )}
          >
            {option.label}
          </p>
          <p className="mt-0.5 text-[11px] leading-tight text-slate-400">
            {option.description}
          </p>
        </button>
      ))}
    </div>
  );
}
