import assert from "node:assert/strict";
import test from "node:test";
import { renderHtml, renderJson, renderMarkdown } from "../src/report.ts";
import { buildPlan } from "../src/plan.ts";
import { sampleInput } from "../src/sample.ts";
import { compareScenarios, sensitivity } from "../src/scenario.ts";

test("five scenarios with movers and plan diffs", () => {
  const scenarios = compareScenarios(sampleInput());
  assert.deepEqual(scenarios.map((s) => s.name), ["balanced", "growth", "efficiency", "delight", "committed"]);
  const growth = scenarios[1];
  assert.ok(growth.order.indexOf("search") < scenarios[0].order.indexOf("search"));
  for (const sc of scenarios) assert.equal(sc.order.length, 12);
});

test("sensitivity rows cover every item with sane ranges", () => {
  const rows = sensitivity(sampleInput());
  assert.equal(rows.length, 12);
  for (const r of rows) {
    assert.ok(r.bestRank <= r.baseRank && r.baseRank <= r.worstRank);
    assert.equal(r.range, r.worstRank - r.bestRank);
  }
});

test("reports escape markup and carry the ranking", () => {
  const input = sampleInput();
  input.items[0].title = "<script>alert(1)</script>";
  const plan = buildPlan(input);
  const scenarios = compareScenarios(input);
  const rows = sensitivity(input);
  const html = renderHtml(input, plan, scenarios, rows);
  assert.ok(!html.includes("<script>alert"));
  assert.ok(html.includes("&lt;script&gt;"));
  const md = renderMarkdown(input, plan, scenarios, rows);
  assert.ok(md.includes("Billing dunning flows"));
  assert.ok(md.includes("## Sensitivity"));
  const parsed = JSON.parse(renderJson(input, plan, scenarios, rows));
  assert.equal(parsed.items[0].id, "dunning");
  assert.equal(parsed.mustScheduled, 4);
});
