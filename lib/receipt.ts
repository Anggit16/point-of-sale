/**
 * Receipt printing.
 *
 * Renders the receipt into a hidden iframe and calls print() on it — this
 * avoids popup blockers (unlike window.open) and keeps the print dialog
 * isolated from the app's own DOM. The @page rule targets 80mm thermal
 * rolls; sending to a normal A4 printer works too (the receipt is simply
 * narrower than the page).
 */
import type { Order } from "@/store/useOrderStore";
import type { StoreSettings } from "@/store/useSettingsStore";
import { formatCurrency } from "./format";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function row(label: string, value: string, className = ""): string {
  return `<div class="row ${className}"><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`;
}

function receiptHtml(order: Order, settings: StoreSettings): string {
  const taxPct = Math.round((order.taxRate ?? 0.1) * 100);
  const itemCount = order.lines.reduce((n, l) => n + l.qty, 0);

  const header = [
    `<div class="center title">${escapeHtml(settings.storeName)}</div>`,
    settings.tagline ? `<div class="center muted">${escapeHtml(settings.tagline)}</div>` : "",
    settings.address ? `<div class="center muted">${escapeHtml(settings.address)}</div>` : "",
    settings.phone ? `<div class="center muted">${escapeHtml(settings.phone)}</div>` : "",
  ]
    .filter(Boolean)
    .join("");

  const meta = [
    row("Order", order.id),
    row("Date", new Date(order.createdAt).toLocaleString()),
    row("Cashier", order.cashier),
    row("Customer", order.customerName),
    row(
      "Payment",
      order.paymentMethod === "qris"
        ? "QRIS"
        : order.paymentMethod === "card"
          ? "Card"
          : "Cash",
    ),
  ].join("");

  const items = order.lines
    .map(
      (line) =>
        `<div class="item">` +
        `<div class="row"><span>${line.qty} x ${escapeHtml(line.name)}</span></div>` +
        `<div class="row muted"><span>@ ${formatCurrency(line.price)}</span><span>${formatCurrency(line.price * line.qty)}</span></div>` +
        `</div>`,
    )
    .join("");

  // Payment rounding: the few Rupiah floored off the due, any method
  // (derived, so legacy orders that predate rounding never show this line).
  const rounding =
    Math.round(
      (order.subtotal - order.discount + order.tax - order.total) * 100,
    ) / 100;

  // A voided order must be unmistakable on paper — big banner up top.
  const voidBanner =
    order.status === "void"
      ? `<div class="center void">*** VOIDED ***</div>` +
        `<div class="center muted">Cancelled ${
          order.voidedAt ? new Date(order.voidedAt).toLocaleString() : ""
        }${order.voidedByName ? ` by ${escapeHtml(order.voidedByName)}` : ""}</div>` +
        `<div class="sep"></div>`
      : "";

  const totals = [
    row("Subtotal", formatCurrency(order.subtotal)),
    ...(order.discount > 0 ? [row(`Discount`, `-${formatCurrency(order.discount)}`)] : []),
    row(`Tax (${taxPct}%)`, formatCurrency(order.tax)),
    ...(rounding > 0 ? [row("Round down", `-${formatCurrency(rounding)}`)] : []),
    row("TOTAL", formatCurrency(order.total), "strong"),
    row("Paid", formatCurrency(order.amountPaid ?? order.total)),
    ...((order.change ?? 0) > 0 ? [row("Change", formatCurrency(order.change))] : []),
  ].join("");

  const footer = settings.receiptFooter
    ? `<div class="center footer">${escapeHtml(settings.receiptFooter)}</div>`
    : `<div class="center footer">Thank you for your purchase!</div>`;

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(order.id)}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: 72mm;
    font-family: "Courier New", Courier, monospace;
    font-size: 12px;
    line-height: 1.45;
    color: #000;
  }
  .center { text-align: center; }
  .title { font-size: 15px; font-weight: bold; }
  .muted { font-size: 11px; color: #333; }
  .sep { border-top: 1px dashed #000; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; gap: 6px; }
  .row.strong { font-weight: bold; font-size: 14px; }
  .void { font-size: 14px; font-weight: bold; letter-spacing: 1px; margin: 4px 0; }
  .item { margin-bottom: 5px; }
  .footer { margin-top: 8px; font-size: 11px; }
</style>
</head>
<body>
  ${header}
  <div class="sep"></div>
  ${voidBanner}
  ${meta}
  <div class="sep"></div>
  ${items}
  <div class="sep"></div>
  ${totals}
  <div class="sep"></div>
  <div class="center muted">${itemCount} item${itemCount === 1 ? "" : "s"}</div>
  ${footer}
</body>
</html>`;
}

/**
 * Send `order` to the printer, formatted as a store-branded receipt using
 * the current settings (name, address, footer…).
 */
export function printOrderReceipt(order: Order, settings: StoreSettings): void {
  if (typeof document === "undefined") return;

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.setAttribute("title", "Receipt");
  // Off-screen (not display:none — some browsers refuse to print hidden docs).
  iframe.style.cssText =
    "position:fixed;left:-10000px;top:0;width:400px;height:800px;border:0;";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(receiptHtml(order, settings));
  doc.close();

  const cleanup = () => {
    if (iframe.isConnected) iframe.remove();
  };
  win.addEventListener("afterprint", cleanup);

  // Print once the iframe has laid the receipt out.
  win.setTimeout(() => {
    win.focus();
    win.print();
  }, 250);

  // Safety net for browsers that never fire `afterprint`.
  window.setTimeout(cleanup, 60_000);
}
