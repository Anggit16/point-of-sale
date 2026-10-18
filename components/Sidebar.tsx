"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  ScanLine,
  Settings,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useAuthStore, type Role } from "@/store/useAuthStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  icon: LucideIcon;
  href: string;
  roles: Role[]; // which roles may see this item
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard", roles: ["admin"] },
  { label: "POS", icon: ScanLine, href: "/", roles: ["admin", "cashier"] },
  { label: "Inventory", icon: Package, href: "/inventory", roles: ["admin"] },
  { label: "Reports", icon: BarChart3, href: "/reports", roles: ["admin", "cashier"] },
  { label: "Transactions", icon: Receipt, href: "/transactions", roles: ["admin", "cashier"] },
  { label: "Shift", icon: Wallet, href: "/shift", roles: ["admin", "cashier"] },
  { label: "Users", icon: Users, href: "/users", roles: ["admin"] },
  { label: "Settings", icon: Settings, href: "/settings", roles: ["admin"] },
];

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const settings = useSettingsStore((s) => s.settings);

  // Nav items are filtered by the signed-in user's role.
  const visibleItems = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role),
  );

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  // Home destination depends on the role (used by the brand <Link>).
  const goHomeHref = user?.role === "admin" ? "/dashboard" : "/";

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const initials = user?.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <aside className="z-30 flex h-full w-16 shrink-0 flex-col border-r border-slate-200 bg-white lg:w-60">
      {/* Brand */}
      <Link
        href={goHomeHref}
        title="Go home"
        className="flex h-16 items-center gap-3 border-b border-slate-100 px-3 lg:px-5"
      >
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-blue-500 text-white shadow-sm shadow-blue-600/30">
          <Store className="h-5 w-5" />
        </div>
        <div className="hidden text-left lg:block">
          <p className="text-sm font-bold tracking-tight text-slate-900">
            {settings.storeName}
          </p>
          <p className="text-[11px] font-medium text-slate-400">
            {settings.tagline}
          </p>
        </div>
      </Link>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-2 lg:p-3">
        {visibleItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <item.icon
                className={cn(
                  "h-5 w-5 shrink-0",
                  active
                    ? "text-white"
                    : "text-slate-400 group-hover:text-slate-600",
                )}
              />
              <span className="hidden lg:inline">{item.label}</span>
              {active && (
                <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-white lg:block" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Signed-in user */}
      <div className="border-t border-slate-100 p-2 lg:p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
            {initials ?? "?"}
          </div>
          <div className="hidden min-w-0 flex-1 lg:block">
            <p className="truncate text-sm font-semibold text-slate-800">
              {user?.name ?? "Guest"}
            </p>
            <p className="truncate text-xs text-slate-400">
              {user?.role === "admin" ? "Administrator" : "Cashier"}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-red-500"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
