import type { Plan, RoadmapInput, ScenarioResult, SensitivityRow } from "./types.ts";

export function esc(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const f1 = (n: number) => n.toFixed(1);
const f2 = (n: number) => n.toFixed(2);

export function renderText(
  input: RoadmapInput,
  plan: Plan,
  scenarios: ScenarioResult[],
  sensitivityRows: SensitivityRow[],
): string {
  const lines: string[] = [];
  lines.push(`${input.name}`);
  lines.push(
    `Weights RICE ${f2(input.weights.rice)}, WSJF ${f2(input.weights.wsjf)}, Kano ${f2(input.weights.kano)}, MoSCoW ${f2(input.weights.moscow)}`,
  );
  lines.push(`Must items scheduled ${plan.mustScheduled} of ${plan.mustTotal}`);
  lines.push("");
  lines.push("Rank  Item                 Score  RICE     WSJF  Quarter   Status");
  const assignment = new Map(plan.assignments.map((a) => [a.id, a]));
  for (const s of plan.scored) {
    const a = assignment.get(s.item.id);
    lines.push(
      `${String(s.rank).padEnd(6)}${s.item.id.padEnd(21)}${f1(s.composite).padEnd(7)}${f1(s.rice).padEnd(9)}${f2(s.wsjf).padEnd(6)}${(a?.quarter ?? "-").padEnd(10)}${a?.status ?? ""}`,
    );
  }
  lines.push("");
  for (const q of plan.quarters) {
    lines.push(`${q.id}: ${q.used} of ${q.capacity} points (${Math.round(q.utilization * 100)} percent) ${q.itemIds.join(", ")}`);
  }
  if (plan.warnings.length) {
    lines.push("");
    lines.push("Warnings");
    for (const w of plan.warnings) lines.push(`- ${w}`);
  }
  lines.push("");
  lines.push("Scenarios");
  for (const sc of scenarios) {
    lines.push(
      `- ${sc.name}: top ${sc.order.slice(0, 3).join(", ")}; entered ${sc.entered.join(", ") || "none"}; left ${sc.left.join(", ") || "none"}`,
    );
  }
  const unstable = sensitivityRows.filter((r) => !r.stable);
  lines.push("");
  lines.push(
    unstable.length
      ? `Sensitive ranks: ${unstable.map((r) => `${r.id} ranks ${r.bestRank}-${r.worstRank} (${r.driver})`).join("; ")}`
      : "Every rank is stable under single estimate changes.",
  );
  return lines.join("\n");
}

export function renderMarkdown(
  input: RoadmapInput,
  plan: Plan,
  scenarios: ScenarioResult[],
  sensitivityRows: SensitivityRow[],
): string {
  const assignment = new Map(plan.assignments.map((a) => [a.id, a]));
  const lines: string[] = [`# ${input.name}`, ""];
  lines.push(
    `Weights: RICE ${f2(input.weights.rice)}, WSJF ${f2(input.weights.wsjf)}, Kano ${f2(input.weights.kano)}, MoSCoW ${f2(input.weights.moscow)}. Must items scheduled ${plan.mustScheduled} of ${plan.mustTotal}.`,
    "",
    "| Rank | Item | Theme | Score | RICE | WSJF | Kano | MoSCoW | Effort | Quarter | Status |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  );
  for (const s of plan.scored) {
    const a = assignment.get(s.item.id);
    lines.push(
      `| ${s.rank} | ${s.item.title} | ${s.item.theme} | ${f1(s.composite)} | ${f1(s.rice)} | ${f2(s.wsjf)} | ${s.item.kano} | ${s.item.moscow} | ${s.item.effort} | ${a?.quarter ?? "-"} | ${a?.status ?? ""} |`,
    );
  }
  lines.push("", "## Capacity", "");
  for (const q of plan.quarters) {
    lines.push(`- ${q.id}: ${q.used} of ${q.capacity} points, ${Math.round(q.utilization * 100)} percent full. ${q.itemIds.join(", ")}`);
  }
  lines.push("", "## Theme share of scheduled effort", "");
  for (const t of plan.themeShare) lines.push(`- ${t.theme}: ${t.effort} points, ${Math.round(t.share * 100)} percent`);
  if (plan.warnings.length) {
    lines.push("", "## Warnings", "");
    for (const w of plan.warnings) lines.push(`- ${w}`);
  }
  lines.push("", "## Scenarios", "");
  for (const sc of scenarios) {
    lines.push(`### ${sc.name}`, "", sc.description, "");
    lines.push(`Order: ${sc.order.join(", ")}`);
    lines.push(`Entered the plan: ${sc.entered.join(", ") || "none"}. Left the plan: ${sc.left.join(", ") || "none"}.`, "");
  }
  lines.push("## Sensitivity", "", "| Item | Rank | Range | Stable | Largest driver |", "| --- | --- | --- | --- | --- |");
  for (const r of sensitivityRows) {
    lines.push(`| ${r.id} | ${r.baseRank} | ${r.bestRank}-${r.worstRank} | ${r.stable ? "yes" : "no"} | ${r.driver} |`);
  }
  return lines.join("\n") + "\n";
}

export function renderHtml(
  input: RoadmapInput,
  plan: Plan,
  scenarios: ScenarioResult[],
  sensitivityRows: SensitivityRow[],
): string {
  const assignment = new Map(plan.assignments.map((a) => [a.id, a]));
  const rows = plan.scored
    .map((s) => {
      const a = assignment.get(s.item.id);
      return `<tr><td>${s.rank}</td><td>${esc(s.item.title)}</td><td>${f1(s.composite)}</td><td>${f1(s.rice)}</td><td>${f2(s.wsjf)}</td><td>${esc(s.item.kano)}</td><td>${esc(s.item.moscow)}</td><td>${esc(a?.quarter ?? "-")}</td><td>${esc(a?.status ?? "")}</td></tr>`;
    })
    .join("\n");
  const quarters = plan.quarters
    .map((q) => `<li>${esc(q.id)}: ${q.used} of ${q.capacity} points (${Math.round(q.utilization * 100)} percent)</li>`)
    .join("\n");
  const scenarioRows = scenarios
    .map((sc) => `<li><strong>${esc(sc.name)}</strong>: ${esc(sc.order.slice(0, 5).join(", "))}</li>`)
    .join("\n");
  const sensitive = sensitivityRows
    .filter((r) => !r.stable)
    .map((r) => `<li>${esc(r.id)} ranks ${r.bestRank}-${r.worstRank}, driven by ${esc(r.driver)}</li>`)
    .join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(input.name)}</title>
<style>body{font-family:system-ui,sans-serif;margin:2rem;color:#17203a}table{border-collapse:collapse}td,th{border:1px solid #ccd;padding:.4rem .6rem;text-align:left}</style>
</head><body><h1>${esc(input.name)}</h1>
<p>Must items scheduled ${plan.mustScheduled} of ${plan.mustTotal}.</p>
<table><thead><tr><th>Rank</th><th>Item</th><th>Score</th><th>RICE</th><th>WSJF</th><th>Kano</th><th>MoSCoW</th><th>Quarter</th><th>Status</th></tr></thead>
<tbody>${rows}</tbody></table>
<h2>Capacity</h2><ul>${quarters}</ul>
<h2>Scenarios</h2><ul>${scenarioRows}</ul>
<h2>Sensitive ranks</h2><ul>${sensitive || "<li>None</li>"}</ul>
</body></html>\n`;
}

export function renderJson(
  input: RoadmapInput,
  plan: Plan,
  scenarios: ScenarioResult[],
  sensitivityRows: SensitivityRow[],
): string {
  const assignment = new Map(plan.assignments.map((a) => [a.id, a]));
  return (
    JSON.stringify(
      {
        name: input.name,
        weights: input.weights,
        mustScheduled: plan.mustScheduled,
        mustTotal: plan.mustTotal,
        items: plan.scored.map((s) => ({
          rank: s.rank,
          id: s.item.id,
          title: s.item.title,
          theme: s.item.theme,
          composite: Number(f2(s.composite)),
          rice: Number(f2(s.rice)),
          wsjf: Number(f2(s.wsjf)),
          riceRank: s.riceRank,
          wsjfRank: s.wsjfRank,
          contested: s.contested,
          kano: s.item.kano,
          kanoBetter: s.kanoBetter,
          kanoWorse: s.kanoWorse,
          moscow: s.item.moscow,
          effort: s.item.effort,
          quarter: assignment.get(s.item.id)?.quarter ?? null,
          status: assignment.get(s.item.id)?.status,
          reasons: s.reasons,
        })),
        quarters: plan.quarters,
        themeShare: plan.themeShare,
        warnings: plan.warnings,
        scenarios,
        sensitivity: sensitivityRows,
      },
      null,
      2,
    ) + "\n"
  );
}
