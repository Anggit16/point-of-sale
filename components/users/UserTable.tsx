"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { useAuthStore, type User } from "@/store/useAuthStore";
import { cn } from "@/lib/utils";

function initialsOf(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * Account list (admin only) with edit / activate / deactivate / delete actions.
 * Guards: cannot delete or deactivate yourself; the last active admin is
 * protected (also enforced in the store).
 */
export default function UserTable({
  users,
  onEdit,
}: {
  users: User[];
  onEdit: (user: User) => void;
}) {
  const currentUser = useAuthStore((s) => s.user);
  const removeUser = useAuthStore((s) => s.removeUser);
  const updateUser = useAuthStore((s) => s.updateUser);
  const [error, setError] = useState("");

  const handleToggleActive = async (target: User) => {
    setError("");
    if (target.id === currentUser?.id) {
      setError("You cannot deactivate your own account.");
      return;
    }
    const next = !target.active;
    const confirmed = window.confirm(
      next
        ? `Reactivate account "${target.username}"? They will be able to sign in again.`
        : `Deactivate account "${target.username}"? They will no longer be able to sign in.`,
    );
    if (!confirmed) return;
    const result = await updateUser(target.id, { active: next });
    if (!result.ok) setError(result.error ?? "Failed to update user");
  };

  const handleDelete = async (target: User) => {
    setError("");
    if (target.id === currentUser?.id) {
      setError("You cannot delete your own account.");
      return;
    }
    const confirmed = window.confirm(
      `Delete account "${target.username}" (${target.name})? This cannot be undone.`,
    );
    if (!confirmed) return;
    const result = await removeUser(target.id);
    if (!result.ok) setError(result.error ?? "Failed to delete user");
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {users.map((user) => {
          const isSelf = user.id === currentUser?.id;
          return (
            <li
              key={user.id}
              className={cn(
                "flex items-center gap-3 px-4 py-3",
                !user.active && "opacity-60",
              )}
            >
              {/* Avatar */}
              <div
                className={cn(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold",
                  user.active
                    ? user.role === "admin"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-emerald-100 text-emerald-700"
                    : "bg-slate-200 text-slate-500",
                )}
              >
                {initialsOf(user.name)}
              </div>

              {/* Name / username */}
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-800">
                  {user.name}
                  {isSelf && (
                    <span className="text-xs font-normal text-slate-400">
                      (you)
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-slate-400">
                  @{user.username} · joined{" "}
                  {new Date(user.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>

              {/* Role / status badge */}
              {!user.active && (
                <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600">
                  Inactive
                </span>
              )}
              {user.active && (
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                    user.role === "admin"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-emerald-50 text-emerald-700",
                  )}
                >
                  {user.role === "admin" ? "Administrator" : "Cashier"}
                </span>
              )}

              {/* Actions */}
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  onClick={() => onEdit(user)}
                  title={`Edit ${user.username}`}
                  aria-label={`Edit ${user.username}`}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleToggleActive(user)}
                  disabled={isSelf}
                  title={
                    isSelf
                      ? "You cannot deactivate your own account"
                      : user.active
                        ? `Deactivate ${user.username}`
                        : `Reactivate ${user.username}`
                  }
                  aria-label={
                    user.active
                      ? `Deactivate ${user.username}`
                      : `Reactivate ${user.username}`
                  }
                  className={cn(
                    "rounded-lg p-2 transition disabled:cursor-not-allowed disabled:opacity-30",
                    user.active
                      ? "text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                      : "text-emerald-500 hover:bg-emerald-50",
                  )}
                >
                  {user.active ? (
                    <UserX className="h-4 w-4" />
                  ) : (
                    <UserCheck className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={() => handleDelete(user)}
                  disabled={isSelf}
                  title={
                    isSelf
                      ? "You cannot delete your own account"
                      : `Delete ${user.username}`
                  }
                  aria-label={`Delete ${user.username}`}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
