import assert from "node:assert/strict";
import test from "node:test";
import { KANO_SCORE, MOSCOW_SCORE, kanoCoefficients, rice, scoreItems, wsjf } from "../src/score.ts";
import { parseRoadmap } from "../src/validate.ts";
import type { RoadmapItem } from "../src/types.ts";

function item(partial: Partial<RoadmapItem> & { id: string }): RoadmapItem {
  return {
    title: partial.id, theme: "general", reach: 1000, impact: 1, confidence: 0.8, effort: 4,
    businessValue: 5, timeCriticality: 3, riskReduction: 3, jobSize: 4,
    kano: "performance", moscow: "should", dependsOn: [], ...partial,
  };
}

test("rice and wsjf formulas", () => {
  assert.equal(rice(item({ id: "a", reach: 2000, impact: 3, confidence: 0.5, effort: 6 })), 500);
  assert.equal(wsjf(item({ id: "a", businessValue: 13, timeCriticality: 8, riskReduction: 3, jobSize: 8 })), 3);
});

test("kano and moscow category scores", () => {
  assert.ok(KANO_SCORE["must-be"] > KANO_SCORE.attractive);
  assert.equal(KANO_SCORE.reverse, 0);
  assert.equal(MOSCOW_SCORE.must, 100);
  assert.equal(MOSCOW_SCORE.wont, 0);
});

test("kano coefficients from survey counts", () => {
  const coef = kanoCoefficients(item({
    id: "a",
    kanoCounts: { attractive: 10, performance: 30, mustBe: 40, indifferent: 20 },
  }));
  assert.equal(coef?.better, 0.4);
  assert.equal(coef?.worse, -0.7);
  assert.equal(kanoCoefficients(item({ id: "b" })), null);
});

test("composite breaks ties by rice then effort then id", () => {
  const weights = { rice: 0, wsjf: 0, kano: 0.5, moscow: 0.5 };
  const scored = scoreItems(
    [item({ id: "b", reach: 500 }), item({ id: "a", reach: 500 }), item({ id: "c", reach: 9000 })],
    weights,
  );
  assert.deepEqual(scored.map((s) => s.item.id), ["c", "a", "b"]);
});

test("contested and low confidence flags", () => {
  const items = [
    item({ id: "reachy", reach: 50000, businessValue: 1, timeCriticality: 1, riskReduction: 1, jobSize: 20, confidence: 0.4 }),
    item({ id: "urgent", reach: 50, businessValue: 13, timeCriticality: 13, riskReduction: 13, jobSize: 1 }),
    item({ id: "m1" }), item({ id: "m2" }), item({ id: "m3" }), item({ id: "m4" }),
  ];
  const scored = scoreItems(items, { rice: 0.35, wsjf: 0.3, kano: 0.15, moscow: 0.2 });
  const reachy = scored.find((s) => s.item.id === "reachy");
  assert.equal(reachy?.contested, true);
  assert.equal(reachy?.lowConfidence, true);
});

test("weights normalize to one", () => {
  const input = parseRoadmap({
    quarters: [{ id: "Q1", capacity: 10 }],
    weights: { rice: 2, wsjf: 1, kano: 1, moscow: 1 },
    items: [{ ...item({ id: "a" }) }],
  });
  const sum = input.weights.rice + input.weights.wsjf + input.weights.kano + input.weights.moscow;
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.ok(Math.abs(input.weights.rice - 0.4) < 1e-9);
});
