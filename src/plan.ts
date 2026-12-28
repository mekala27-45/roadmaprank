import { scoreItems } from "./score.ts";
import type { Assignment, Plan, RoadmapInput, ScoredItem, Weights } from "./types.ts";

// Greedy capacity fill in rank order among dependency-ready items.
// A dependency may land in the same quarter, sequenced ahead inside it,
// but never in a later quarter than the item that needs it.
export function buildPlan(input: RoadmapInput, weights: Weights = input.weights): Plan {
  const scored = scoreItems(input.items, weights);
  const byId = new Map(scored.map((s) => [s.item.id, s]));
  const loads = input.quarters.map((q) => ({
    id: q.id,
    capacity: q.capacity,
    used: 0,
    remaining: q.capacity,
    utilization: 0,
    itemIds: [] as string[],
  }));
  const maxCapacity = Math.max(...loads.map((q) => q.capacity));
  const assignments = new Map<string, Assignment>();
  const quarterIndex = new Map<string, number>();

  for (const s of scored) {
    if (s.item.moscow === "wont") {
      assignments.set(s.item.id, {
        id: s.item.id,
        quarter: null,
        status: "excluded",
        note: "MoSCoW wont for this horizon",
      });
    }
  }

  const pending = new Set(scored.filter((s) => !assignments.has(s.item.id)).map((s) => s.item.id));
  while (pending.size) {
    const ready = [...pending]
      .map((id) => byId.get(id) as ScoredItem)
      .filter((s) => s.item.dependsOn.every((d) => assignments.has(d)))
      .sort((a, b) => a.rank - b.rank);
    if (!ready.length) break;
    const next = ready[0];
    const item = next.item;
    pending.delete(item.id);

    const blockedBy = item.dependsOn.filter((d) => assignments.get(d)?.status !== "scheduled");
    if (blockedBy.length) {
      assignments.set(item.id, {
        id: item.id,
        quarter: null,
        status: "blocked",
        note: `waiting on unscheduled ${blockedBy.join(", ")}`,
      });
      continue;
    }
    if (item.effort > maxCapacity) {
      assignments.set(item.id, {
        id: item.id,
        quarter: null,
        status: "oversized",
        note: `effort ${item.effort} exceeds largest quarter capacity ${maxCapacity}, split the item`,
      });
      continue;
    }
    const earliest = Math.max(0, ...item.dependsOn.map((d) => quarterIndex.get(d) ?? 0));
    let placed = -1;
    for (let i = earliest; i < loads.length; i++) {
      if (loads[i].remaining >= item.effort) {
        placed = i;
        break;
      }
    }
    if (placed < 0) {
      assignments.set(item.id, {
        id: item.id,
        quarter: null,
        status: "unscheduled",
        note: "no quarter has room left at this rank",
      });
      continue;
    }
    loads[placed].used += item.effort;
    loads[placed].remaining -= item.effort;
    loads[placed].itemIds.push(item.id);
    quarterIndex.set(item.id, placed);
    assignments.set(item.id, { id: item.id, quarter: loads[placed].id, status: "scheduled", note: "" });
  }
  for (const id of pending) {
    assignments.set(id, { id, quarter: null, status: "blocked", note: "dependency chain did not resolve" });
  }
  for (const q of loads) q.utilization = q.capacity ? q.used / q.capacity : 0;

  const orderedAssignments = scored.map((s) => assignments.get(s.item.id) as Assignment);
  const musts = scored.filter((s) => s.item.moscow === "must");
  const mustScheduled = musts.filter((s) => assignments.get(s.item.id)?.status === "scheduled").length;

  const warnings: string[] = [];
  for (const s of musts) {
    const a = assignments.get(s.item.id);
    if (a && a.status !== "scheduled") warnings.push(`must item ${s.item.id} is ${a.status}: ${a.note}`);
  }
  for (const s of scored) {
    const a = assignments.get(s.item.id);
    if (a?.status === "oversized") warnings.push(`oversized item ${s.item.id} needs splitting before it can be planned`);
    if (s.contested) warnings.push(`contested item ${s.item.id}: RICE rank ${s.riceRank}, WSJF rank ${s.wsjfRank}`);
    if (s.lowConfidence && a?.status === "scheduled") {
      warnings.push(`scheduled item ${s.item.id} rests on low confidence ${Math.round(s.item.confidence * 100)} percent`);
    }
  }
  for (const q of loads) {
    if (q.utilization > 0.95) warnings.push(`quarter ${q.id} is ${Math.round(q.utilization * 100)} percent full, no slack`);
  }

  const themeEffort = new Map<string, number>();
  let scheduledEffort = 0;
  for (const s of scored) {
    if (assignments.get(s.item.id)?.status === "scheduled") {
      themeEffort.set(s.item.theme, (themeEffort.get(s.item.theme) ?? 0) + s.item.effort);
      scheduledEffort += s.item.effort;
    }
  }
  const themeShare = [...themeEffort.entries()]
    .map(([theme, effort]) => ({ theme, effort, share: scheduledEffort ? effort / scheduledEffort : 0 }))
    .sort((a, b) => b.effort - a.effort || a.theme.localeCompare(b.theme));

  return {
    scored,
    assignments: orderedAssignments,
    quarters: loads,
    mustTotal: musts.length,
    mustScheduled,
    warnings,
    themeShare,
  };
}
