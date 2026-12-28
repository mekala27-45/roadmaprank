import { Refusal } from "./types.ts";
import type { KanoCategory, MoscowCategory, RoadmapInput, RoadmapItem } from "./types.ts";

const KANO: KanoCategory[] = ["must-be", "performance", "attractive", "indifferent", "reverse"];
const MOSCOW: MoscowCategory[] = ["must", "should", "could", "wont"];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function num(
  rec: Record<string, unknown>,
  key: string,
  label: string,
  problems: string[],
  min: number,
  max: number,
  exclusiveMin = false,
): number {
  const v = rec[key];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    problems.push(`${label}.${key} must be a finite number`);
    return 0;
  }
  if ((exclusiveMin ? v <= min : v < min) || v > max) {
    problems.push(`${label}.${key} must be ${exclusiveMin ? "above" : "at least"} ${min} and at most ${max}, got ${v}`);
  }
  return v;
}

export function parseRoadmap(raw: unknown): RoadmapInput {
  const problems: string[] = [];
  if (!isRecord(raw)) throw new Refusal(["input must be a JSON object"]);
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Roadmap";

  const quarters: { id: string; capacity: number }[] = [];
  if (!Array.isArray(raw.quarters) || raw.quarters.length === 0) {
    problems.push("quarters must be a non-empty array");
  } else {
    const seen = new Set<string>();
    raw.quarters.forEach((q, i) => {
      if (!isRecord(q)) {
        problems.push(`quarters[${i}] must be an object`);
        return;
      }
      const id = typeof q.id === "string" ? q.id.trim() : "";
      if (!id) problems.push(`quarters[${i}].id must be a non-empty string`);
      if (seen.has(id)) problems.push(`duplicate quarter id ${id}`);
      seen.add(id);
      const capacity = num(q, "capacity", `quarters[${i}]`, problems, 0, 100000, true);
      quarters.push({ id, capacity });
    });
  }

  const weights = { rice: 0.35, wsjf: 0.3, kano: 0.15, moscow: 0.2 };
  if (raw.weights !== undefined) {
    if (!isRecord(raw.weights)) {
      problems.push("weights must be an object");
    } else {
      for (const k of ["rice", "wsjf", "kano", "moscow"] as const) {
        if (raw.weights[k] !== undefined) weights[k] = num(raw.weights, k, "weights", problems, 0, 100);
      }
    }
  }
  const weightSum = weights.rice + weights.wsjf + weights.kano + weights.moscow;
  if (weightSum <= 0) problems.push("weights must sum to more than zero");

  const items: RoadmapItem[] = [];
  if (!Array.isArray(raw.items) || raw.items.length === 0) {
    problems.push("items must be a non-empty array");
  } else {
    const seen = new Set<string>();
    raw.items.forEach((entry, i) => {
      const label = `items[${i}]`;
      if (!isRecord(entry)) {
        problems.push(`${label} must be an object`);
        return;
      }
      const id = typeof entry.id === "string" ? entry.id.trim() : "";
      if (!id) problems.push(`${label}.id must be a non-empty string`);
      if (seen.has(id)) problems.push(`duplicate item id ${id}`);
      seen.add(id);
      const title = typeof entry.title === "string" ? entry.title.trim() : "";
      if (!title) problems.push(`${label}.title must be a non-empty string`);
      const theme = typeof entry.theme === "string" && entry.theme.trim() ? entry.theme.trim() : "general";

      let confidence = num(entry, "confidence", label, problems, 0, 100, true);
      if (confidence > 1) confidence = confidence / 100;

      const kano = entry.kano as KanoCategory;
      if (!KANO.includes(kano)) problems.push(`${label}.kano must be one of ${KANO.join(", ")}`);
      const moscow = entry.moscow as MoscowCategory;
      if (!MOSCOW.includes(moscow)) problems.push(`${label}.moscow must be one of ${MOSCOW.join(", ")}`);

      let kanoCounts: RoadmapItem["kanoCounts"];
      if (entry.kanoCounts !== undefined) {
        if (!isRecord(entry.kanoCounts)) {
          problems.push(`${label}.kanoCounts must be an object`);
        } else {
          kanoCounts = {
            attractive: num(entry.kanoCounts, "attractive", `${label}.kanoCounts`, problems, 0, 1000000),
            performance: num(entry.kanoCounts, "performance", `${label}.kanoCounts`, problems, 0, 1000000),
            mustBe: num(entry.kanoCounts, "mustBe", `${label}.kanoCounts`, problems, 0, 1000000),
            indifferent: num(entry.kanoCounts, "indifferent", `${label}.kanoCounts`, problems, 0, 1000000),
          };
          const total = kanoCounts.attractive + kanoCounts.performance + kanoCounts.mustBe + kanoCounts.indifferent;
          if (total <= 0) problems.push(`${label}.kanoCounts must sum to more than zero`);
        }
      }

      const dependsOn: string[] = [];
      if (entry.dependsOn !== undefined) {
        if (!Array.isArray(entry.dependsOn)) {
          problems.push(`${label}.dependsOn must be an array of item ids`);
        } else {
          for (const d of entry.dependsOn) {
            if (typeof d !== "string" || !d.trim()) problems.push(`${label}.dependsOn entries must be non-empty strings`);
            else if (d.trim() === id) problems.push(`${label} cannot depend on itself`);
            else dependsOn.push(d.trim());
          }
        }
      }

      items.push({
        id,
        title,
        theme,
        reach: num(entry, "reach", label, problems, 0, 1000000000),
        impact: num(entry, "impact", label, problems, 0, 5, true),
        confidence,
        effort: num(entry, "effort", label, problems, 0, 100000, true),
        businessValue: num(entry, "businessValue", label, problems, 0, 20),
        timeCriticality: num(entry, "timeCriticality", label, problems, 0, 20),
        riskReduction: num(entry, "riskReduction", label, problems, 0, 20),
        jobSize: num(entry, "jobSize", label, problems, 0, 1000, true),
        kano: KANO.includes(kano) ? kano : "indifferent",
        kanoCounts,
        moscow: MOSCOW.includes(moscow) ? moscow : "could",
        dependsOn,
      });
    });

    const ids = new Set(items.map((it) => it.id));
    for (const it of items) {
      for (const d of it.dependsOn) {
        if (!ids.has(d)) problems.push(`item ${it.id} depends on unknown item ${d}`);
      }
    }
    const cycle = findCycle(items);
    if (cycle) problems.push(`dependency cycle: ${cycle.join(" -> ")}`);
  }

  if (problems.length) throw new Refusal(problems);
  const scale = 1 / weightSum;
  return {
    name,
    quarters,
    weights: {
      rice: weights.rice * scale,
      wsjf: weights.wsjf * scale,
      kano: weights.kano * scale,
      moscow: weights.moscow * scale,
    },
    items,
  };
}

export function findCycle(items: RoadmapItem[]): string[] | null {
  const byId = new Map(items.map((it) => [it.id, it]));
  const state = new Map<string, number>();
  const stack: string[] = [];
  const visit = (id: string): string[] | null => {
    state.set(id, 1);
    stack.push(id);
    for (const dep of byId.get(id)?.dependsOn ?? []) {
      if (!byId.has(dep)) continue;
      if (state.get(dep) === 1) return [...stack.slice(stack.indexOf(dep)), dep];
      if (!state.has(dep)) {
        const found = visit(dep);
        if (found) return found;
      }
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };
  for (const it of items) {
    if (!state.has(it.id)) {
      const found = visit(it.id);
      if (found) return found;
    }
  }
  return null;
}

export function parseRoadmapJson(text: string): RoadmapInput {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Refusal(["input is not valid JSON"]);
  }
  return parseRoadmap(raw);
}
