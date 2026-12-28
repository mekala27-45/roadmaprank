import { buildPlan } from "./plan.ts";
import { compareScenarios, sensitivity } from "./scenario.ts";
import { sampleInput } from "./sample.ts";
import { kanoCoefficients, rice, scoreItems, wsjf } from "./score.ts";
import { parseRoadmap } from "./validate.ts";
import { Refusal } from "./types.ts";
import type { RoadmapItem } from "./types.ts";

function item(partial: Partial<RoadmapItem> & { id: string }): RoadmapItem {
  return {
    title: partial.id,
    theme: "general",
    reach: 1000,
    impact: 1,
    confidence: 0.8,
    effort: 4,
    businessValue: 5,
    timeCriticality: 3,
    riskReduction: 3,
    jobSize: 4,
    kano: "performance",
    moscow: "should",
    dependsOn: [],
    ...partial,
  };
}

function input(items: RoadmapItem[], capacity = 10) {
  return parseRoadmap({
    name: "eval",
    quarters: [{ id: "Q1", capacity }],
    items: items.map((it) => ({ ...it })),
  });
}

export function runEval(): { name: string; pass: boolean; detail: string }[] {
  const gates: { name: string; pass: boolean; detail: string }[] = [];
  const gate = (name: string, pass: boolean, detail = "") => gates.push({ name, pass, detail });

  gate("rice formula", rice(item({ id: "a", reach: 1000, impact: 2, confidence: 0.5, effort: 4 })) === 250);
  gate("wsjf formula", wsjf(item({ id: "a", businessValue: 8, timeCriticality: 5, riskReduction: 3, jobSize: 4 })) === 4);
  const coef = kanoCoefficients(
    item({ id: "a", kanoCounts: { attractive: 48, performance: 22, mustBe: 6, indifferent: 24 } }),
  );
  gate("kano coefficients", !!coef && Math.abs(coef.better - 0.7) < 1e-9 && Math.abs(coef.worse + 0.28) < 1e-9);

  const pct = input([item({ id: "a", confidence: 80 })]);
  gate("confidence percent normalized", pct.items[0].confidence === 0.8);

  const ranked = scoreItems(
    [item({ id: "weak", reach: 100 }), item({ id: "strong", reach: 9000, moscow: "must", kano: "must-be" })],
    { rice: 0.35, wsjf: 0.3, kano: 0.15, moscow: 0.2 },
  );
  gate("composite ordering", ranked[0].item.id === "strong" && ranked[0].rank === 1);

  const depPlan = buildPlan(
    parseRoadmap({
      name: "deps",
      quarters: [
        { id: "Q1", capacity: 6 },
        { id: "Q2", capacity: 6 },
      ],
      items: [
        { ...item({ id: "base", effort: 6, reach: 5000 }) },
        { ...item({ id: "child", effort: 6, reach: 9000, dependsOn: ["base"] }) },
        { ...item({ id: "spill", effort: 6, reach: 100 }) },
      ],
    }),
  );
  const depAssign = new Map(depPlan.assignments.map((a) => [a.id, a]));
  gate(
    "dependency never lands later than dependent",
    depAssign.get("base")?.quarter === "Q1" && depAssign.get("child")?.quarter === "Q2",
    `${depAssign.get("base")?.quarter} then ${depAssign.get("child")?.quarter}`,
  );
  gate("capacity overflow unscheduled", depAssign.get("spill")?.status === "unscheduled");

  const wontPlan = buildPlan(
    input([item({ id: "gone", moscow: "wont" }), item({ id: "stuck", dependsOn: ["gone"] })]),
  );
  const wontAssign = new Map(wontPlan.assignments.map((a) => [a.id, a]));
  gate("wont excluded and dependent blocked",
    wontAssign.get("gone")?.status === "excluded" && wontAssign.get("stuck")?.status === "blocked");

  const bigPlan = buildPlan(input([item({ id: "huge", effort: 40 })], 10));
  gate("oversized flagged for splitting", bigPlan.assignments[0].status === "oversized");

  const mustPlan = buildPlan(
    input(
      [
        item({ id: "must-a", moscow: "must", effort: 8, reach: 9000 }),
        item({ id: "must-b", moscow: "must", effort: 8, reach: 100 }),
      ],
      10,
    ),
  );
  gate(
    "unscheduled must warned",
    mustPlan.mustScheduled === 1 && mustPlan.warnings.some((w) => w.includes("must-b")),
  );

  let cycleProblems = 0;
  try {
    input([item({ id: "a", dependsOn: ["b"] }), item({ id: "b", dependsOn: ["a"] })]);
  } catch (err) {
    if (err instanceof Refusal) cycleProblems = err.problems.filter((p) => p.includes("cycle")).length;
  }
  gate("dependency cycle refused", cycleProblems === 1);

  let problemCount = 0;
  try {
    parseRoadmap({
      quarters: [{ id: "Q1", capacity: 10 }],
      weights: { rice: 0, wsjf: 0, kano: 0, moscow: 0 },
      items: [
        { ...item({ id: "a" }), kano: "shiny", dependsOn: ["ghost"] },
        { ...item({ id: "a" }) },
      ],
    });
  } catch (err) {
    if (err instanceof Refusal) problemCount = err.problems.length;
  }
  gate("invalid input lists every problem", problemCount >= 4, `${problemCount} problems`);

  const growthInput = input([
    item({ id: "reachy", reach: 20000, businessValue: 1, timeCriticality: 1, riskReduction: 1, jobSize: 13, moscow: "could", kano: "indifferent" }),
    item({ id: "urgent", reach: 200, businessValue: 13, timeCriticality: 13, riskReduction: 13, jobSize: 2, moscow: "must", kano: "must-be" }),
    item({ id: "middle", reach: 2000 }),
  ], 100);
  const scenarios = compareScenarios(growthInput);
  const growth = scenarios.find((s) => s.name === "growth");
  const balanced = scenarios.find((s) => s.name === "balanced");
  gate(
    "growth scenario lifts reach",
    !!growth && !!balanced &&
      growth.order.indexOf("reachy") < balanced.order.indexOf("reachy"),
    `balanced ${balanced?.order.join(",")} growth ${growth?.order.join(",")}`,
  );

  const closeInput = input(
    [
      item({ id: "one", reach: 3000, effort: 4 }),
      item({ id: "two", reach: 2900, effort: 4 }),
      item({ id: "three", reach: 2800, effort: 4 }),
      item({ id: "four", reach: 2700, effort: 4 }),
      item({ id: "five", reach: 100, effort: 4 }),
    ],
    100,
  );
  const rows = sensitivity(closeInput);
  gate("close ranks flagged sensitive", rows.some((r) => !r.stable), rows.map((r) => `${r.id}:${r.bestRank}-${r.worstRank}`).join(" "));

  const sample = sampleInput();
  const plan = buildPlan(sample);
  const again = buildPlan(sample);
  gate(
    "sample deterministic",
    plan.scored.map((s) => s.item.id).join() === again.scored.map((s) => s.item.id).join(),
  );
  const shareSum = plan.themeShare.reduce((sum, t) => sum + t.share, 0);
  gate("theme share sums to one", Math.abs(shareSum - 1) < 1e-9, shareSum.toFixed(3));
  gate("sample must coverage complete", plan.mustScheduled === plan.mustTotal, `${plan.mustScheduled} of ${plan.mustTotal}`);
  const legacy = plan.assignments.find((a) => a.id === "legacy-reports");
  gate("sample wont excluded", legacy?.status === "excluded");
  const depOrderOk = sample.items.every((it) => {
    const mine = plan.assignments.find((a) => a.id === it.id);
    if (mine?.status !== "scheduled") return true;
    return it.dependsOn.every((d) => {
      const dep = plan.assignments.find((a) => a.id === d);
      return dep?.status === "scheduled" &&
        sample.quarters.findIndex((q) => q.id === dep.quarter) <=
          sample.quarters.findIndex((q) => q.id === mine.quarter);
    });
  });
  gate("sample dependencies respected", depOrderOk);
  const capacityOk = plan.quarters.every((q) => q.used <= q.capacity);
  gate("sample capacity respected", capacityOk);

  return gates;
}
