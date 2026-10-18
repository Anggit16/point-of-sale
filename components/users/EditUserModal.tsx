"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { useAuthStore, type User } from "@/store/useAuthStore";
import RolePicker from "./RolePicker";

/**
 * Modal to edit an existing account: name, role, password and active state.
 * (Username is immutable — it is the login identifier.)
 */
export default function EditUserModal({
  user,
  onClose,
}: {
  user: User;
  onClose: () => void;
}) {
  const updateUser = useAuthStore((s) => s.updateUser);
  const isSelf = useAuthStore((s) => s.user?.id === user.id);

  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [newPassword, setNewPassword] = useState("");
  const [active, setActive] = useState(user.active);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await updateUser(user.id, {
      name,
      role,
      active,
      password: newPassword === "" ? undefined : newPassword,
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? "Failed to update user");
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
            <h2 className="text-base font-bold text-slate-900">Edit user</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              @{user.username} ·{" "}
              {user.role === "admin" ? "Administrator" : "Cashier"}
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
              Full name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
              Role
            </label>
            <RolePicker value={role} onChange={setRole} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
              New password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current (min. 8)"
              autoComplete="new-password"
              minLength={8}
              disabled={loading}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
            />
          </div>

          {/* Active toggle */}
          <button
            type="button"
            onClick={() => setActive((v) => !v)}
            disabled={loading}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 transition hover:border-slate-300 disabled:opacity-50"
          >
            <div className="text-left">
              <p className="text-sm font-semibold text-slate-700">
                Account active
              </p>
              <p className="text-xs text-slate-400">
                Inactive accounts cannot sign in
              </p>
            </div>
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                active ? "bg-emerald-500" : "bg-slate-200"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  active ? "left-[22px]" : "left-0.5"
                }`}
              />
            </span>
          </button>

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
              {loading && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              {loading ? "Saving..." : "Save changes"}
            </button>
          </div>

          {isSelf && (
            <p className="text-center text-xs text-slate-400">
              You are editing your own account.
            </p>
          )}
        </form>
      </motion.div>
    </motion.div>
  );
}
