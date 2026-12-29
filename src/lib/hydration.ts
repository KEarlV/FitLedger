/**
 * Resolve the hydration count for a local calendar day.
 * A previous day's count is never carried into the new day.
 */
export function hydrationForDay(
  count: unknown,
  savedDay: unknown,
  today: string,
): { count: number; day: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    throw new RangeError("A valid local calendar day is required.");
  }

  const normalized = typeof count === "number" && Number.isFinite(count)
    ? Math.max(0, Math.floor(count))
    : 0;

  return {
    count: savedDay === today ? normalized : 0,
    day: today,
  };
}
