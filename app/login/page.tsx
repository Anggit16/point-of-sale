"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  User as UserIcon,
} from "lucide-react";
import AuthCard from "@/components/AuthCard";
import { useAuthStore } from "@/store/useAuthStore";

export default function LoginPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);
  const login = useAuthStore((s) => s.login);
  const resetDemo = useAuthStore((s) => s.resetDemo);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Already signed in → send to the role's home page
  useEffect(() => {
    if (hydrated && user) router.replace(user.role === "admin" ? "/dashboard" : "/");
  }, [hydrated, user, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await login(username, password);
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? "Login failed");
      return;
    }
    // Redirect handled by the effect above once `user` is set.
  };

  if (!hydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to your Vendly POS terminal">
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="relative">
          <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            autoComplete="username"
            disabled={loading}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
          />
        </div>

        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
            disabled={loading}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      {/* Demo credentials */}
      <div className="mt-6 rounded-xl bg-slate-50 p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Demo accounts
        </p>
        <div className="mt-2 space-y-1.5 text-xs text-slate-600">
          <p>
            <span className="font-mono font-semibold text-slate-800">admin / admin123</span>
            {"  ·  "}Administrator
          </p>
          <p>
            <span className="font-mono font-semibold text-slate-800">kasir / kasir123</span>
            {"  ·  "}Cashier
          </p>
        </div>
      </div>

      {/* Locked out? Restore the demo data */}
      <div className="mt-4 flex items-center justify-center">
        <button
          onClick={() => {
            const confirmed = window.confirm(
              "Reset all demo data? This will erase all users, products and orders stored in this browser and restore the original demo data.",
            );
            if (confirmed) resetDemo();
          }}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
        >
          <RotateCcw className="h-3 w-3" />
          Reset demo data
        </button>
      </div>

      <p className="mt-4 text-center text-sm text-slate-500">
        No account yet?{" "}
        <button
          onClick={() => router.push("/register")}
          className="font-semibold text-blue-600 hover:underline"
        >
          Register
        </button>
      </p>
    </AuthCard>
  );
}
