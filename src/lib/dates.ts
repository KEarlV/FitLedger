/**
 * Returns a stable YYYY-MM-DD key using the browser's local calendar date.
 * Avoids UTC conversion so day-based logs follow the user's local day.
 *
 * Invalid Date instances are rejected instead of leaking a malformed key into
 * date-based records and filters.
 */
export function localDayKey(date: Date): string {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new RangeError("A valid date is required to create a local day key.");
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
