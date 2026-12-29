import test from "node:test";
import assert from "node:assert/strict";
import { hydrationForDay } from "../src/lib/hydration.ts";

test("keeps today's hydration count", () => {
  assert.deepEqual(hydrationForDay(5, "2026-12-29", "2026-12-29"), {
    count: 5,
    day: "2026-12-29",
  });
});

test("resets a prior day's hydration count at local day rollover", () => {
  assert.deepEqual(hydrationForDay(8, "2026-12-28", "2026-12-29"), {
    count: 0,
    day: "2026-12-29",
  });
});

test("normalizes malformed or negative hydration counts", () => {
  assert.equal(hydrationForDay(Number.NaN, "2026-12-29", "2026-12-29").count, 0);
  assert.equal(hydrationForDay(-3, "2026-12-29", "2026-12-29").count, 0);
  assert.equal(hydrationForDay(3.9, "2026-12-29", "2026-12-29").count, 3);
});

test("rejects an invalid current calendar day", () => {
  assert.throws(() => hydrationForDay(2, "2026-12-29", "not-a-day"), RangeError);
});
