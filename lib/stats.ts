import type { Order } from "@/store/useOrderStore";

/**
 * Pure helpers to derive sales statistics from the order history.
 * Easy to unit test — no React, no store.
 */

export type Period = "today" | "7d" | "30d" | "all";

export function filterOrdersByPeriod(orders: Order[], period: Period): Order[] {
  const now = new Date();
  return orders.filter((order) => {
    if (period === "all") return true;
    const created = new Date(order.createdAt);
    if (period === "today") return created.toDateString() === now.toDateString();
    const days = period === "7d" ? 7 : 30;
    return created.getTime() >= now.getTime() - days * 24 * 60 * 60 * 1000;
  });
}

/**
 * Voided orders are history, not sales — every money view (summaries,
 * dashboards, exports) must run through this filter first.
 */
export function activeOrders(orders: Order[]): Order[] {
  return orders.filter((order) => order.status !== "void");
}

export interface ProductStat {
  name: string;
  qty: number;
  revenue: number;
}

export interface OrderSummary {
  revenue: number;
  orderCount: number;
  itemsSold: number;
  avgTransaction: number;
  cashTotal: number;
  cardTotal: number;
  qrisTotal: number;
  productStats: ProductStat[];
}

export function summarizeOrders(orders: Order[]): OrderSummary {
  // Defense in depth: even when a caller forgets activeOrders(), a voided
  // order must never count as revenue, items or product performance.
  const sales = activeOrders(orders);
  const revenue = sales.reduce((sum, o) => sum + o.total, 0);
  const orderCount = sales.length;
  const itemsSold = sales.reduce(
    (sum, o) => sum + o.lines.reduce((n, l) => n + l.qty, 0),
    0,
  );
  const avgTransaction = orderCount > 0 ? revenue / orderCount : 0;
  const cashTotal = sales
    .filter((o) => o.paymentMethod === "cash")
    .reduce((sum, o) => sum + o.total, 0);
  const cardTotal = sales
    .filter((o) => o.paymentMethod === "card")
    .reduce((sum, o) => sum + o.total, 0);
  const qrisTotal = sales
    .filter((o) => o.paymentMethod === "qris")
    .reduce((sum, o) => sum + o.total, 0);

  const byProduct = new Map<string, ProductStat>();
  for (const order of sales) {
    for (const line of order.lines) {
      const entry =
        byProduct.get(line.name) ?? { name: line.name, qty: 0, revenue: 0 };
      entry.qty += line.qty;
      entry.revenue += line.price * line.qty;
      byProduct.set(line.name, entry);
    }
  }
  const productStats = [...byProduct.values()].sort((a, b) => b.qty - a.qty);

  return {
    revenue,
    orderCount,
    itemsSold,
    avgTransaction,
    cashTotal,
    cardTotal,
    qrisTotal,
    productStats,
  };
}
