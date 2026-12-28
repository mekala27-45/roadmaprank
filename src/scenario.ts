import { buildPlan } from "./plan.ts";
import { scoreItems } from "./score.ts";
import type { RoadmapInput, ScenarioResult, SensitivityRow, Weights } from "./types.ts";

export const SCENARIOS: { name: string; description: string; weights: Weights }[] = [
  {
    name: "balanced",
    description: "The weights supplied with the roadmap",
    weights: { rice: 0.35, wsjf: 0.3, kano: 0.15, moscow: 0.2 },
  },
  {
    name: "growth",
    description: "Reach and impact lead, RICE carries the rank",
    weights: { rice: 0.6, wsjf: 0.15, kano: 0.1, moscow: 0.15 },
  },
  {
    name: "efficiency",
    description: "Cost of delay per job size leads, WSJF carries the rank",
    weights: { rice: 0.15, wsjf: 0.6, kano: 0.1, moscow: 0.15 },
  },
  {
    name: "delight",
    description: "Customer satisfaction shape leads, Kano carries more weight",
    weights: { rice: 0.25, wsjf: 0.15, kano: 0.45, moscow: 0.15 },
  },
  {
    name: "committed",
    description: "MoSCoW commitments lead the rank",
    weights: { rice: 0.2, wsjf: 0.15, kano: 0.1, moscow: 0.55 },
  },
];

export function compareScenarios(input: RoadmapInput): ScenarioResult[] {
  const base = buildPlan(input);
  const baseRank = new Map(base.scored.map((s) => [s.item.id, s.rank]));
  const baseScheduled = new Set(
    base.assignments.filter((a) => a.status === "scheduled").map((a) => a.id),
  );
  return SCENARIOS.map((scenario) => {
    const weights = scenario.name === "balanced" ? input.weights : scenario.weights;
    const plan = buildPlan(input, weights);
    const scheduled = plan.assignments.filter((a) => a.status === "scheduled").map((a) => a.id);
    const scheduledSet = new Set(scheduled);
    const movers = plan.scored
      .map((s) => ({
        id: s.item.id,
        from: baseRank.get(s.item.id) ?? 0,
        to: s.rank,
        delta: (baseRank.get(s.item.id) ?? 0) - s.rank,
      }))
      .filter((m) => m.delta !== 0)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.id.localeCompare(b.id))
      .slice(0, 5);
    return {
      name: scenario.name,
      description: scenario.description,
      weights,
      order: plan.scored.map((s) => s.item.id),
      scheduled,
      movers,
      entered: scheduled.filter((id) => !baseScheduled.has(id)),
      left: [...baseScheduled].filter((id) => !scheduledSet.has(id)),
    };
  });
}

// One input at a time moves while the rest hold still. The rank range
// shows which positions survive estimation error and which rest on it.
export function sensitivity(input: RoadmapInput): SensitivityRow[] {
  const base = scoreItems(input.items, input.weights);
  const baseRank = new Map(base.map((s) => [s.item.id, s.rank]));
  const perturbations: { label: string; apply: (item: RoadmapInput["items"][number]) => RoadmapInput["items"][number] }[] = [
    { label: "effort up 25 percent", apply: (it) => ({ ...it, effort: it.effort * 1.25 }) },
    { label: "effort down 25 percent", apply: (it) => ({ ...it, effort: it.effort * 0.75 }) },
    { label: "confidence up 20 points", apply: (it) => ({ ...it, confidence: Math.min(1, it.confidence + 0.2) }) },
    { label: "confidence down 20 points", apply: (it) => ({ ...it, confidence: Math.max(0.05, it.confidence - 0.2) }) },
    { label: "reach up 25 percent", apply: (it) => ({ ...it, reach: it.reach * 1.25 }) },
    { label: "reach down 25 percent", apply: (it) => ({ ...it, reach: it.reach * 0.75 }) },
  ];
  return base.map((s) => {
    let best = s.rank;
    let worst = s.rank;
    let driver = "no single estimate moves it";
    let biggestMove = 0;
    for (const p of perturbations) {
      const changed = input.items.map((it) => (it.id === s.item.id ? p.apply(it) : it));
      const rescored = scoreItems(changed, input.weights);
      const rank = rescored.find((r) => r.item.id === s.item.id)?.rank ?? s.rank;
      best = Math.min(best, rank);
      worst = Math.max(worst, rank);
      if (Math.abs(rank - s.rank) > biggestMove) {
        biggestMove = Math.abs(rank - s.rank);
        driver = p.label;
      }
    }
    const range = worst - best;
    return {
      id: s.item.id,
      baseRank: baseRank.get(s.item.id) ?? s.rank,
      bestRank: best,
      worstRank: worst,
      range,
      stable: range <= 2,
      driver,
    };
  });
}
