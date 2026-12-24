import test from "node:test";
import assert from "node:assert/strict";
import { progressPercent } from "../src/lib/progress.ts";

test("unconfigured and invalid targets show zero progress", () => {
  assert.equal(progressPercent(12, 0), 0);
  assert.equal(progressPercent(12, -1), 0);
  assert.equal(progressPercent(12, Number.NaN), 0);
  assert.equal(progressPercent(Number.POSITIVE_INFINITY, 100), 0);
});

test("progress is rounded and bounded between zero and one hundred", () => {
  assert.equal(progressPercent(1, 3), 33);
  assert.equal(progressPercent(2, 3), 67);
  assert.equal(progressPercent(-5, 10), 0);
  assert.equal(progressPercent(150, 100), 100);
});
