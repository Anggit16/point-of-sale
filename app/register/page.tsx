"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  User as UserIcon,
  UserPlus,
} from "lucide-react";
import AuthCard from "@/components/AuthCard";
import AuthGuard from "@/components/AuthGuard";
import UserForm from "@/components/users/UserForm";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * "Create user" page — ADMIN ONLY.
 * Signed-out users → /login, non-admins → / (their home).
 */
export default function RegisterPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);

  useEffect(() => {
    if (!hydrated) return;
    if (!user) router.replace("/login");
    else if (user.role !== "admin") router.replace("/");
  }, [hydrated, user, router]);

  return (
    <AuthGuard roles={["admin"]}>
      <AuthCard
        title="Create new user"
        subtitle="Add a user to your Vendly POS terminal"
      >
        <div className="mt-6">
          <UserForm />
        </div>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
          Only administrators can create accounts.
        </p>
      </AuthCard>
    </AuthGuard>
  );
}
