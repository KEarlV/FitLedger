import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSuggestedExercises } from "../src/lib/workout-plan.ts";

const library = [
  { name: "Goblet squat", muscle: "Legs", equipment: "Dumbbell", kind: "weighted", sets: "3", reps: "10", weight: "" },
  { name: "Push-up", muscle: "Chest", equipment: "Bodyweight", kind: "bodyweight", sets: "3", reps: "12", weight: "" },
];

test("only exact exercise-library names are accepted", () => {
  const result = normalizeSuggestedExercises([
    { name: "Goblet squat", sets: 3, reps: 10 },
    { name: "Goblet squat (AI variation)", sets: 3, reps: 10 },
    { name: "Unknown exercise", sets: 2, reps: 8 },
  ], library);
  assert.deepEqual(result.map((item) => item.name), ["Goblet squat"]);
});

test("generated loads are always blank and exercise metadata comes from the library", () => {
  const [exercise] = normalizeSuggestedExercises([
    { name: "Goblet squat", muscle: "Entire body", equipment: "Barbell", kind: "timed", weight: "100", sets: 3, reps: 10 },
  ], library);
  assert.equal(exercise.muscle, "Legs");
  assert.equal(exercise.equipment, "Dumbbell");
  assert.equal(exercise.kind, "weighted");
  assert.equal(exercise.weight, "");
});

test("sets and reps are rounded and bounded", () => {
  const result = normalizeSuggestedExercises([
    { name: "Goblet squat", sets: 99, reps: 1000 },
    { name: "Push-up", sets: -5, reps: 0 },
  ], library);
  assert.deepEqual(result.map(({ sets, reps }) => ({ sets, reps })), [
    { sets: "4", reps: "60" },
    { sets: "1", reps: "1" },
  ]);
});

test("invalid numeric suggestions use conservative defaults", () => {
  const [exercise] = normalizeSuggestedExercises([
    { name: "Push-up", sets: "not a number", reps: Number.NaN },
  ], library);
  assert.equal(exercise.sets, "2");
  assert.equal(exercise.reps, "10");
});

test("blank strings and non-numeric types use defaults instead of minimums", () => {
  const [exercise] = normalizeSuggestedExercises([
    { name: "Goblet squat", sets: "  ", reps: true },
  ], library);
  assert.equal(exercise.sets, "2");
  assert.equal(exercise.reps, "10");
});

test("duplicate suggestions are collapsed without duplicating an exercise", () => {
  const result = normalizeSuggestedExercises([
    { name: "Push-up", sets: 2, reps: 8 },
    { name: "Push-up", sets: 4, reps: 15 },
    { name: "Goblet squat", sets: 3, reps: 10 },
  ], library);
  assert.deepEqual(result.map((item) => item.name), ["Push-up", "Goblet squat"]);
  assert.equal(result[0].sets, "2");
});

test("malformed suggestions are ignored and output is capped at seven", () => {
  const suggestions = [
    null,
    "Push-up",
    {},
    ...Array.from({ length: 10 }, () => ({ name: "Push-up", sets: 2, reps: 8 })),
  ];
  const result = normalizeSuggestedExercises(suggestions, library);
  assert.equal(result.length, 1);
  assert.ok(result.every((item) => item.name === "Push-up"));
});

test("non-array model output produces an empty plan", () => {
  assert.deepEqual(normalizeSuggestedExercises({ name: "Push-up" }, library), []);
});

test("large suggestion arrays stop after seven accepted exercises", () => {
  const extendedLibrary = Array.from({ length: 12 }, (_, index) => ({
    name: `Exercise ${index + 1}`,
    muscle: "Full body",
    equipment: "Bodyweight",
    kind: "bodyweight",
    sets: "3",
    reps: "10",
    weight: "",
  }));
  const suggestions = extendedLibrary.map(({ name }) => ({ name, sets: 3, reps: 10 }));
  const result = normalizeSuggestedExercises(suggestions, extendedLibrary);
  assert.equal(result.length, 7);
  assert.deepEqual(result.map(({ name }) => name), extendedLibrary.slice(0, 7).map(({ name }) => name));
});
