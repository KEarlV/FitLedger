import test from "node:test";
import assert from "node:assert/strict";
import { localDayKey } from "../src/lib/dates.ts";

test("local day keys use local calendar fields rather than UTC conversion", () => {
  const date = new Date(2026, 11, 21, 23, 59, 59);
  assert.equal(localDayKey(date), "2026-12-21");
});

test("local day keys roll over at local midnight", () => {
  const beforeMidnight = new Date(2026, 11, 21, 23, 59, 59);
  const afterMidnight = new Date(2026, 11, 22, 0, 0, 0);
  assert.equal(localDayKey(beforeMidnight), "2026-12-21");
  assert.equal(localDayKey(afterMidnight), "2026-12-22");
});

test("local day keys handle leap days and month boundaries", () => {
  assert.equal(localDayKey(new Date(2024, 1, 29, 12)), "2024-02-29");
  assert.equal(localDayKey(new Date(2026, 0, 1, 12)), "2026-01-01");
});

test("formatting a day key does not mutate its date", () => {
  const date = new Date(2026, 6, 4, 9, 30);
  const timestamp = date.getTime();
  assert.equal(localDayKey(date), "2026-07-04");
  assert.equal(date.getTime(), timestamp);
});

test("invalid dates are rejected instead of producing malformed day keys", () => {
  assert.throws(() => localDayKey(new Date(Number.NaN)), {
    name: "RangeError",
    message: "A valid date is required to create a local day key.",
  });
  assert.throws(() => localDayKey(null), {
    name: "RangeError",
    message: "A valid date is required to create a local day key.",
  });
});
