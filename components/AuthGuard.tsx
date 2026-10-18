"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuthStore, type Role } from "@/store/useAuthStore";

/**
 * Route guard for client pages.
 * - Waits for the auth bootstrap (token → /api/me) to finish
 * - Unauthenticated → /login
 * - Wrong role     → role's home page
 * Pass `roles` to restrict a page (e.g. roles={["admin"]}).
 */
export default function AuthGuard({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: Role[];
}) {
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);
  const router = useRouter();

  const allowed = !roles || (user !== null && roles.includes(user.role));

  useEffect(() => {
    if (!hydrated) return;
    if (!user) router.replace("/login");
    else if (!allowed) router.replace(user.role === "admin" ? "/dashboard" : "/");
  }, [user, hydrated, router, allowed]);

  if (!hydrated || !allowed) {
    return (
      <div className="grid h-screen place-items-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return <>{children}</>;
}
