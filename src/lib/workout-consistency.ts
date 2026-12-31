import { localDayKey } from "./dates.ts";

export type WorkoutConsistency = {
  streak: number;
  workoutsThisWeek: number;
  workoutDaysThisWeek: string[];
};

/** Summarize distinct workout days using the user's local calendar. */
export function summarizeWorkoutConsistency(startedAtValues: readonly string[], today = new Date()): WorkoutConsistency {
  const days = new Set<string>();
  for (const value of startedAtValues) {
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) days.add(localDayKey(date));
  }

  const todayDate = new Date(today);
  if (!Number.isFinite(todayDate.getTime())) throw new RangeError("A valid current date is required.");
  todayDate.setHours(0, 0, 0, 0);

  const todayKey = localDayKey(todayDate);
  const yesterday = new Date(todayDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const cursor = new Date(days.has(todayKey) ? todayDate : yesterday);
  let streak = 0;
  while (days.has(localDayKey(cursor)) && streak < 370) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const workoutDaysThisWeek = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(todayDate);
    day.setDate(day.getDate() - 6 + index);
    return localDayKey(day);
  }).filter((day) => days.has(day));

  return {
    streak,
    workoutsThisWeek: workoutDaysThisWeek.length,
    workoutDaysThisWeek,
  };
}
