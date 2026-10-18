/**
 * Format a number as Indonesian Rupiah — the app's one and only currency.
 *
 * This is the single source of money formatting for the whole app — every
 * price, total, chart label and printed receipt goes through here. It is a
 * pure function (no store, no network) so it can be called from plain
 * helpers like the receipt renderer and CSV builders without any setup.
 *
 * Whole-Rupiah display with no decimals, per Indonesian convention:
 * "Rp 15.000" (id-ID groups thousands with a dot).
 */
export const formatCurrency = (value: number): string =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);

/**
 * Payment rounding: the amount DUE — for cash AND card alike — is floored to
 * the nearest 100 IDR (18.257 -> 18.200), so change and charged amounts stay
 * in round figures. This mirrors the server rule in OrderController::store
 * (floor(round(total, 2) / 100) * 100), which stays the authority: if the
 * two ever disagree, the server's value wins.
 */
export const dueRounded = (total: number): number =>
  Math.floor(Math.round(total) / 100) * 100;
