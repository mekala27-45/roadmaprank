export type KanoCategory = "must-be" | "performance" | "attractive" | "indifferent" | "reverse";
export type MoscowCategory = "must" | "should" | "could" | "wont";

export interface KanoCounts {
  attractive: number;
  performance: number;
  mustBe: number;
  indifferent: number;
}

export interface RoadmapItem {
  id: string;
  title: string;
  theme: string;
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
  businessValue: number;
  timeCriticality: number;
  riskReduction: number;
  jobSize: number;
  kano: KanoCategory;
  kanoCounts?: KanoCounts;
  moscow: MoscowCategory;
  dependsOn: string[];
}

export interface Quarter {
  id: string;
  capacity: number;
}

export interface Weights {
  rice: number;
  wsjf: number;
  kano: number;
  moscow: number;
}

export interface RoadmapInput {
  name: string;
  quarters: Quarter[];
  weights: Weights;
  items: RoadmapItem[];
}

export interface ScoredItem {
  item: RoadmapItem;
  rice: number;
  wsjf: number;
  kanoScore: number;
  moscowScore: number;
  riceNorm: number;
  wsjfNorm: number;
  composite: number;
  rank: number;
  riceRank: number;
  wsjfRank: number;
  contested: boolean;
  lowConfidence: boolean;
  kanoBetter: number | null;
  kanoWorse: number | null;
  reasons: string[];
}

export interface Assignment {
  id: string;
  quarter: string | null;
  status: "scheduled" | "unscheduled" | "excluded" | "blocked" | "oversized";
  note: string;
}

export interface QuarterLoad {
  id: string;
  capacity: number;
  used: number;
  remaining: number;
  utilization: number;
  itemIds: string[];
}

export interface Plan {
  scored: ScoredItem[];
  assignments: Assignment[];
  quarters: QuarterLoad[];
  mustTotal: number;
  mustScheduled: number;
  warnings: string[];
  themeShare: { theme: string; effort: number; share: number }[];
}

export interface ScenarioResult {
  name: string;
  description: string;
  weights: Weights;
  order: string[];
  scheduled: string[];
  movers: { id: string; from: number; to: number; delta: number }[];
  entered: string[];
  left: string[];
}

export interface SensitivityRow {
  id: string;
  baseRank: number;
  bestRank: number;
  worstRank: number;
  range: number;
  stable: boolean;
  driver: string;
}

export class Refusal extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(problems.join("; "));
    this.problems = problems;
  }
}
