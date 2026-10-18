"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import UserForm from "@/components/users/UserForm";
import UserTable from "@/components/users/UserTable";
import EditUserModal from "@/components/users/EditUserModal";
import { useAuthStore, type User } from "@/store/useAuthStore";

/**
 * Users page (ADMIN ONLY): create accounts, edit them,
 * activate/deactivate and delete them.
 */
export default function UsersPage() {
  const users = useAuthStore((s) => s.users);
  const fetchUsers = useAuthStore((s) => s.fetchUsers);
  const [editing, setEditing] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Load users from the API on mount.
  useEffect(() => {
    (async () => {
      setLoading(true);
      await fetchUsers();
      setLoading(false);
    })();
  }, [fetchUsers]);

  return (
    <AuthGuard roles={["admin"]}>
      <AppShell>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-2xl space-y-6">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                User management
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Create accounts for your team and control who can access the
                POS.
              </p>
            </div>

            {/* Create account */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800">
                Create new account
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Cashiers can use POS, customers and reports. Administrators
                have full access.
              </p>
              <div className="mt-4">
                <UserForm />
              </div>
            </section>

            {/* Account list */}
            <section>
              <h2 className="mb-2 text-sm font-bold text-slate-800">
                Accounts ({users.length})
              </h2>
              {loading ? (
                <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : (
                <UserTable users={users} onEdit={setEditing} />
              )}
            </section>
          </div>
        </div>

        {/* Edit modal */}
        <AnimatePresence>
          {editing && (
            <EditUserModal user={editing} onClose={() => setEditing(null)} />
          )}
        </AnimatePresence>
      </AppShell>
    </AuthGuard>
  );
}
