import type { KanoCategory, MoscowCategory, RoadmapItem, ScoredItem, Weights } from "./types.ts";

export const KANO_SCORE: Record<KanoCategory, number> = {
  "must-be": 90,
  performance: 70,
  attractive: 60,
  indifferent: 20,
  reverse: 0,
};

export const MOSCOW_SCORE: Record<MoscowCategory, number> = {
  must: 100,
  should: 70,
  could: 40,
  wont: 0,
};

export function rice(item: RoadmapItem): number {
  return (item.reach * item.impact * item.confidence) / item.effort;
}

export function wsjf(item: RoadmapItem): number {
  return (item.businessValue + item.timeCriticality + item.riskReduction) / item.jobSize;
}

export function kanoCoefficients(item: RoadmapItem): { better: number; worse: number } | null {
  const c = item.kanoCounts;
  if (!c) return null;
  const total = c.attractive + c.performance + c.mustBe + c.indifferent;
  if (total <= 0) return null;
  return {
    better: (c.attractive + c.performance) / total,
    worse: -(c.performance + c.mustBe) / total,
  };
}

function logNorm(value: number, max: number): number {
  if (max <= 0) return 0;
  return (100 * Math.log1p(value)) / Math.log1p(max);
}

function rankMap(values: { id: string; value: number }[]): Map<string, number> {
  const sorted = [...values].sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  return new Map(sorted.map((v, i) => [v.id, i + 1]));
}

export function scoreItems(items: RoadmapItem[], weights: Weights): ScoredItem[] {
  const riceValues = items.map((item) => ({ id: item.id, value: rice(item) }));
  const wsjfValues = items.map((item) => ({ id: item.id, value: wsjf(item) }));
  const maxRice = Math.max(0, ...riceValues.map((v) => v.value));
  const maxWsjf = Math.max(0, ...wsjfValues.map((v) => v.value));
  const riceRanks = rankMap(riceValues);
  const wsjfRanks = rankMap(wsjfValues);
  const contestedGap = Math.max(3, Math.ceil(items.length / 3));

  const scored: ScoredItem[] = items.map((item) => {
    const r = rice(item);
    const w = wsjf(item);
    const riceNorm = logNorm(r, maxRice);
    const wsjfNorm = logNorm(w, maxWsjf);
    const kanoScore = KANO_SCORE[item.kano];
    const moscowScore = MOSCOW_SCORE[item.moscow];
    const composite =
      weights.rice * riceNorm + weights.wsjf * wsjfNorm + weights.kano * kanoScore + weights.moscow * moscowScore;
    const coef = kanoCoefficients(item);
    const reasons: string[] = [];
    if (item.moscow === "must") reasons.push("MoSCoW must");
    if (item.kano === "must-be") reasons.push("Kano must-be, absence hurts");
    if (item.kano === "reverse") reasons.push("Kano reverse, presence can hurt");
    if (item.confidence < 0.5) reasons.push(`low confidence ${Math.round(item.confidence * 100)} percent`);
    if (item.timeCriticality >= 8) reasons.push("time critical");
    if (item.riskReduction >= 8) reasons.push("large risk reduction");
    const riceRank = riceRanks.get(item.id) ?? 0;
    const wsjfRank = wsjfRanks.get(item.id) ?? 0;
    const contested = Math.abs(riceRank - wsjfRank) >= contestedGap;
    if (contested) reasons.push(`frameworks disagree, RICE rank ${riceRank} against WSJF rank ${wsjfRank}`);
    return {
      item,
      rice: r,
      wsjf: w,
      kanoScore,
      moscowScore,
      riceNorm,
      wsjfNorm,
      composite,
      rank: 0,
      riceRank,
      wsjfRank,
      contested,
      lowConfidence: item.confidence < 0.5,
      kanoBetter: coef ? coef.better : null,
      kanoWorse: coef ? coef.worse : null,
      reasons,
    };
  });

  scored.sort(
    (a, b) =>
      b.composite - a.composite || b.rice - a.rice || a.item.effort - b.item.effort || a.item.id.localeCompare(b.item.id),
  );
  scored.forEach((s, i) => {
    s.rank = i + 1;
  });
  return scored;
}
