/**
 * Returns a stable YYYY-MM-DD key using the browser's local calendar date.
 * Avoids UTC conversion so day-based logs follow the user's local day.
 */
export function localDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
