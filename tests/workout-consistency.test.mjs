import test from "node:test";
import assert from "node:assert/strict";
import { summarizeWorkoutConsistency } from "../src/lib/workout-consistency.ts";

// These fixtures use +08:00 timestamps; pin the test process to the same
// local calendar zone so CI runners in UTC exercise the intended boundaries.
process.env.TZ = "Asia/Manila";

test("counts distinct workout days and ignores duplicate sessions", () => {
  const result = summarizeWorkoutConsistency([
    "2026-12-30T08:00:00+08:00",
    "2026-12-30T18:00:00+08:00",
    "2026-12-29T08:00:00+08:00",
    "not-a-date",
  ], new Date("2026-12-30T12:00:00+08:00"));

  assert.equal(result.streak, 2);
  assert.equal(result.workoutsThisWeek, 2);
  assert.deepEqual(result.workoutDaysThisWeek, ["2026-12-29", "2026-12-30"]);
});

test("continues a streak from yesterday when there is no workout today", () => {
  const result = summarizeWorkoutConsistency([
    "2026-12-29T09:00:00+08:00",
    "2026-12-28T09:00:00+08:00",
    "2026-12-26T09:00:00+08:00",
  ], new Date("2026-12-30T12:00:00+08:00"));

  assert.equal(result.streak, 2);
  assert.equal(result.workoutsThisWeek, 3);
});

test("breaks a streak when the most recent workout is older than yesterday", () => {
  const result = summarizeWorkoutConsistency([
    "2026-12-27T09:00:00+08:00",
  ], new Date("2026-12-30T12:00:00+08:00"));

  assert.equal(result.streak, 0);
  assert.equal(result.workoutsThisWeek, 1);
});

test("uses local calendar boundaries for the seven-day window", () => {
  const result = summarizeWorkoutConsistency([
    "2026-12-24T23:50:00+08:00",
    "2026-12-25T00:10:00+08:00",
    "2026-12-23T23:59:00+08:00",
  ], new Date("2026-12-30T12:00:00+08:00"));

  assert.deepEqual(result.workoutDaysThisWeek, ["2026-12-24", "2026-12-25"]);
});

test("rejects an invalid reference date", () => {
  assert.throws(
    () => summarizeWorkoutConsistency([], new Date("invalid")),
    { name: "RangeError" },
  );
});
