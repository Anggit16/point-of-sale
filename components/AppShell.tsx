"use client";

import Sidebar from "./Sidebar";

/**
 * App chrome shared by all authenticated pages:
 * left sidebar + center content column (+ optional right panel, used by POS).
 */
export default function AppShell({
  children,
  panel,
}: {
  children: React.ReactNode;
  panel?: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
      {panel}
    </div>
  );
}
