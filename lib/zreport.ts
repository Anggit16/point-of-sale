/**
 * Z-report (end-of-shift) printing — the same hidden-iframe technique as
 * the order receipt (lib/receipt.ts): 80mm thermal roll, no popup blockers.
 * Prints the SNAPSHOT stored on the closed shift, so the paper always
 * matches the saved history.
 */
import type { Shift } from "@/store/useShiftStore";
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

function zreportHtml(shift: Shift, storeName: string): string {
  const diff = shift.difference ?? 0;
  const diffLabel =
    diff === 0 ? "Difference" : diff > 0 ? "Difference (over)" : "Difference (short)";

  const summary = [
    row("Opening float", formatCurrency(shift.openingFloat)),
    row("Cash in", `+${formatCurrency(shift.cashIn ?? 0)}`),
    row("Cash refunds", `-${formatCurrency(shift.refunds ?? 0)}`),
    row("EXPECTED", formatCurrency(shift.expectedCash ?? 0), "strong"),
    row("COUNTED", formatCurrency(shift.countedCash ?? 0), "strong"),
    row(
      diffLabel,
      `${diff > 0 ? "+" : diff < 0 ? "-" : ""}${formatCurrency(Math.abs(diff))}`,
      diff === 0 ? "strong" : "strong alert",
    ),
    row("Card total", formatCurrency(shift.cardTotal ?? 0)),
    row("QRIS total", formatCurrency(shift.qrTotal ?? 0)),
    row(
      "TOTAL SALES",
      formatCurrency(shift.totalSales ?? 0),
      "strong",
    ),
  ].join("");

  const meta = [
    row("Shift", `#${shift.id}`),
    row("Cashier", shift.cashier),
    row("Opened", new Date(shift.openedAt).toLocaleString()),
    row("Closed", shift.closedAt ? new Date(shift.closedAt).toLocaleString() : "-"),
  ].join("");

  const note = shift.note
    ? `<div class="sep"></div><div class="center muted">Note: ${escapeHtml(shift.note)}</div>`
    : "";

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Z-Report #${shift.id}</title>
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
  .row.alert { text-decoration: none; }
  .alertmark { font-weight: bold; text-align: center; margin-top: 4px; }
</style>
</head>
<body>
  <div class="center title">${escapeHtml(storeName)}</div>
  <div class="center muted">Z-REPORT / END OF SHIFT</div>
  <div class="sep"></div>
  ${meta}
  <div class="sep"></div>
  ${summary}
  ${diff !== 0 ? `<div class="alertmark">*** ${diff > 0 ? "OVER" : "SHORT"} ***</div>` : ""}
  ${note}
  <div class="sep"></div>
  <div class="center muted">Signed: ____________________</div>
</body>
</html>`;
}

/**
 * Send the closed `shift` to the printer as an 80mm Z-report using the
 * current store name.
 */
export function printZReport(shift: Shift, storeName: string): void {
  if (typeof document === "undefined") return;

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.setAttribute("title", "Z-Report");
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
  doc.write(zreportHtml(shift, storeName));
  doc.close();

  const cleanup = () => {
    if (iframe.isConnected) iframe.remove();
  };
  win.addEventListener("afterprint", cleanup);

  win.setTimeout(() => {
    win.focus();
    win.print();
  }, 250);

  window.setTimeout(cleanup, 60_000);
}
