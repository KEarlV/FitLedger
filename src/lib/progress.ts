/**
 * Convert a current value and positive target into a safe progress percentage.
 * Missing, invalid, or non-positive targets are treated as unconfigured (0%),
 * and values below zero never produce negative progress.
 */
export function progressPercent(value: number, target: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / target) * 100)));
}
