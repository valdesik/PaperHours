/**
 * Format hours: show as integer if whole number, otherwise up to 2 decimal places
 * but trim trailing zeros after decimal point.
 * Examples: 8 -> "8", 7.5 -> "7.5", 3.0 -> "3", 2.25 -> "2.25", 0.25 -> "0.25"
 */
export function formatHours(h: number): string {
  if (Number.isInteger(h)) return String(h);
  // Use 2 decimals then strip trailing zeros
  const s = h.toFixed(2);
  return s.replace(/\.?0+$/, "");
}
