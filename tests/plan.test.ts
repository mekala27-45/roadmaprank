import assert from "node:assert/strict";
import test from "node:test";
import { buildPlan } from "../src/plan.ts";
import { sampleInput } from "../src/sample.ts";
import { parseRoadmap } from "../src/validate.ts";
import { Refusal } from "../src/types.ts";
import type { RoadmapItem } from "../src/types.ts";

function item(partial: Partial<RoadmapItem> & { id: string }): RoadmapItem {
  return {
    title: partial.id, theme: "general", reach: 1000, impact: 1, confidence: 0.8, effort: 4,
    businessValue: 5, timeCriticality: 3, riskReduction: 3, jobSize: 4,
    kano: "performance", moscow: "should", dependsOn: [], ...partial,
  };
}

test("capacity fill respects quarter limits", () => {
  const plan = buildPlan(parseRoadmap({
    quarters: [{ id: "Q1", capacity: 8 }, { id: "Q2", capacity: 8 }],
    items: [
      { ...item({ id: "a", effort: 8, reach: 9000 }) },
      { ...item({ id: "b", effort: 8, reach: 8000 }) },
      { ...item({ id: "c", effort: 8, reach: 100 }) },
    ],
  }));
  assert.deepEqual(plan.quarters.map((q) => q.used), [8, 8]);
  assert.equal(plan.assignments.find((a) => a.id === "c")?.status, "unscheduled");
});

test("dependent waits for its dependency quarter", () => {
  const plan = buildPlan(parseRoadmap({
    quarters: [{ id: "Q1", capacity: 5 }, { id: "Q2", capacity: 5 }],
    items: [
      { ...item({ id: "child", effort: 5, reach: 99999, dependsOn: ["base"] }) },
      { ...item({ id: "base", effort: 5, reach: 10 }) },
    ],
  }));
  const byId = new Map(plan.assignments.map((a) => [a.id, a]));
  assert.equal(byId.get("base")?.quarter, "Q1");
  assert.equal(byId.get("child")?.quarter, "Q2");
});

test("blocked chain propagates", () => {
  const plan = buildPlan(parseRoadmap({
    quarters: [{ id: "Q1", capacity: 4 }],
    items: [
      { ...item({ id: "gone", moscow: "wont" }) },
      { ...item({ id: "mid", dependsOn: ["gone"] }) },
      { ...item({ id: "leaf", dependsOn: ["mid"] }) },
    ],
  }));
  const byId = new Map(plan.assignments.map((a) => [a.id, a.status]));
  assert.equal(byId.get("mid"), "blocked");
  assert.equal(byId.get("leaf"), "blocked");
});

test("validation refuses with every problem named", () => {
  assert.throws(
    () => parseRoadmap({
      quarters: [{ id: "Q1", capacity: -1 }, { id: "Q1", capacity: 5 }],
      items: [{ ...item({ id: "a", effort: 0, confidence: 0 }), moscow: "maybe", dependsOn: ["a", "ghost"] }],
    }),
    (err: unknown) => err instanceof Refusal && err.problems.length >= 5,
  );
});

test("sample plan invariants", () => {
  const input = sampleInput();
  const plan = buildPlan(input);
  assert.equal(plan.scored.length, 12);
  assert.equal(plan.mustScheduled, 4);
  assert.ok(plan.quarters.every((q) => q.used <= q.capacity));
  assert.equal(plan.assignments.find((a) => a.id === "offline")?.status, "unscheduled");
  assert.equal(plan.scored[0].item.id, "dunning");
});
