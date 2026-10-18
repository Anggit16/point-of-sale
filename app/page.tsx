"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ShoppingCart } from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import TopBar from "@/components/TopBar";
import ProductGrid from "@/components/ProductGrid";
import OrderPanel from "@/components/order/OrderPanel";
import { usePosStore } from "@/store/usePosStore";

/**
 * Cashier / POS screen
 * Layout: [Sidebar] [Catalog (search + chips + grid)] [Order panel]
 */
export default function PosPage() {
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const itemCount = usePosStore((s) => s.cart.reduce((n, l) => n + l.qty, 0));

  return (
    <AuthGuard>
      <AppShell
        panel={
          /* Right: current order (desktop) */
          <aside className="hidden h-full w-[360px] shrink-0 border-l border-slate-200 lg:block xl:w-[400px]">
            <OrderPanel />
          </aside>
        }
      >
        {/* Center: sticky header + product catalog */}
        <TopBar />
        <ProductGrid />
      </AppShell>

      {/* Mobile: floating cart button with item badge */}
      <motion.button
        whileTap={{ scale: 0.92 }}
        onClick={() => setMobileCartOpen(true)}
        aria-label="Open cart"
        className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white shadow-xl shadow-blue-600/30 lg:hidden"
      >
        <ShoppingCart className="h-5 w-5" />
        Cart
        {itemCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-bold text-blue-600">
            {itemCount}
          </span>
        )}
      </motion.button>

      {/* Mobile: cart drawer */}
      <AnimatePresence>
        {mobileCartOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileCartOpen(false)}
              className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 right-0 z-50 w-[min(400px,100vw)] lg:hidden"
            >
              <OrderPanel onClose={() => setMobileCartOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </AuthGuard>
  );
}
