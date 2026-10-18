/**
 * CSV export helpers.
 *
 * Tuned for real-world spreadsheet use, especially Indonesian Excel:
 * - `;` as the list separator (id-ID regional settings use `,` as the decimal
 *   separator, so Excel there expects `;` between columns)
 * - UTF-8 BOM so accented/Indonesian text renders correctly
 * - numbers formatted with the LOCALE decimal separator and no thousands
 *   grouping, so Excel parses them as numbers instead of text
 */

const LIST_SEPARATOR = ";";

/** Decimal separator of the current locale: "," in id-ID, "." in en-US. */
const DECIMAL_SEPARATOR = new Intl.NumberFormat().format(1.1).charAt(1);

/**
 * A number cell safe for spreadsheets: integers stay plain ("16"), decimals
 * get 2 places with the locale decimal separator ("14.36" -> "14,36" in id-ID).
 */
export function csvNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const plain = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return plain.replace(".", DECIMAL_SEPARATOR);
}

/** Quote a text cell when it contains the separator, quotes or newlines. */
function escapeCell(value: string): string {
  return /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export type CsvCell = string | number;
export type CsvRow = CsvCell[];

/** Serialize rows into CSV text (`;`-separated, CRLF line endings). */
export function toCsv(rows: CsvRow[]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => (typeof cell === "number" ? csvNumber(cell) : escapeCell(cell)))
        .join(LIST_SEPARATOR),
    )
    .join("\r\n");
}

/** Trigger a browser download of the given rows as a .csv file. */
export function downloadCsv(filename: string, rows: CsvRow[]): void {
  // BOM keeps UTF-8 text intact when opened in Excel.
  const blob = new Blob(["\uFEFF" + toCsv(rows)], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor); // Firefox requires the anchor in the DOM
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
