export type Exercise = {
  name: string;
  muscle: string;
  equipment: string;
  kind: "weighted" | "bodyweight" | "timed";
  sets: string;
  reps: string;
  weight: string;
};

const clampWholeNumber = (value: unknown, fallback: number, min: number, max: number) => {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
};

/**
 * Treat generated output as untrusted: only exact library entries are accepted.
 * Training loads always remain blank so the model cannot invent a user's weight.
 * Duplicate suggestions are collapsed and processing stops at the seven-exercise cap.
 */
export function normalizeSuggestedExercises(
  suggestions: unknown,
  available: Exercise[],
): Exercise[] {
  if (!Array.isArray(suggestions)) return [];

  const byName = new Map(available.map((exercise) => [exercise.name, exercise]));
  const seen = new Set<string>();
  const normalized: Exercise[] = [];

  for (const candidate of suggestions) {
    if (!candidate || typeof candidate !== "object" || !("name" in candidate)) continue;

    const item = candidate as { name: unknown; sets?: unknown; reps?: unknown };
    if (typeof item.name !== "string" || seen.has(item.name)) continue;

    const original = byName.get(item.name);
    if (!original) continue;

    seen.add(item.name);
    normalized.push({
      ...original,
      sets: String(clampWholeNumber(item.sets, 2, 1, 4)),
      reps: String(clampWholeNumber(item.reps, 10, 1, 60)),
      weight: "",
    });

    if (normalized.length === 7) break;
  }

  return normalized;
}
