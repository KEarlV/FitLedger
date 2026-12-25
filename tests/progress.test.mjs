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

test("non-finite values and targets never produce invalid progress", () => {
  assert.equal(progressPercent(Number.NaN, 100), 0);
  assert.equal(progressPercent(Number.NEGATIVE_INFINITY, 100), 0);
  assert.equal(progressPercent(10, Number.POSITIVE_INFINITY), 0);
  assert.equal(progressPercent(10, Number.NEGATIVE_INFINITY), 0);
});

test("finite extreme ratios remain safely bounded", () => {
  assert.equal(progressPercent(Number.MAX_VALUE, Number.MIN_VALUE), 100);
  assert.equal(progressPercent(Number.MIN_VALUE, Number.MAX_VALUE), 0);
});
