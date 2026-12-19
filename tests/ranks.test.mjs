import test from "node:test";
import assert from "node:assert/strict";
import { getRank, RANKS } from "../src/lib/ranks.ts";

test("rank boundaries are inclusive and transition exactly at the next threshold", () => {
  for (let index = 0; index < RANKS.length - 1; index += 1) {
    const current = RANKS[index];
    const next = RANKS[index + 1];
    assert.equal(getRank(current.min).rank, current.name);
    assert.equal(getRank(current.max).rank, current.name);
    assert.equal(getRank(next.min).rank, next.name);
  }
});

test("negative, non-finite and fractional XP are normalized safely", () => {
  assert.equal(getRank(-25).xp, 0);
  assert.equal(getRank(Number.NaN).xp, 0);
  assert.equal(getRank(Number.POSITIVE_INFINITY).xp, 0);
  assert.equal(getRank(249.9).xp, 249);
  assert.equal(getRank(249.9).rank, "Bronze");
});

test("progress remains bounded and XP-to-next never becomes negative", () => {
  for (let xp = -10; xp <= 10000; xp += 7) {
    const rank = getRank(xp);
    assert.ok(rank.progress >= 0 && rank.progress <= 100, `progress out of range at XP ${xp}`);
    assert.ok(rank.xpToNext >= 0, `negative XP remainder at XP ${xp}`);
  }
});

test("the highest rank is complete and has no phantom next rank", () => {
  const rank = getRank(Number.MAX_SAFE_INTEGER);
  assert.equal(rank.rank, RANKS.at(-1).name);
  assert.equal(rank.nextRank, null);
  assert.equal(rank.nextXp, null);
  assert.equal(rank.xpToNext, 0);
  assert.equal(rank.progress, 100);
});

test("rank progression is monotonic across the full ladder", () => {
  let previousIndex = -1;
  for (let xp = 0; xp <= 10000; xp += 1) {
    const index = RANKS.findIndex((rank) => xp >= rank.min && xp <= rank.max);
    assert.ok(index >= previousIndex);
    previousIndex = index;
  }
});
