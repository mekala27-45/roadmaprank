import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runEval } from "./eval.ts";
import { buildPlan } from "./plan.ts";
import { renderHtml, renderJson, renderMarkdown, renderText } from "./report.ts";
import { sampleInput } from "./sample.ts";
import { compareScenarios, sensitivity } from "./scenario.ts";
import { parseRoadmapJson } from "./validate.ts";
import { Refusal } from "./types.ts";
import type { RoadmapInput } from "./types.ts";

function render(input: RoadmapInput, format: string): string {
  const plan = buildPlan(input);
  const scenarios = compareScenarios(input);
  const rows = sensitivity(input);
  if (format === "markdown") return renderMarkdown(input, plan, scenarios, rows);
  if (format === "html") return renderHtml(input, plan, scenarios, rows);
  if (format === "json") return renderJson(input, plan, scenarios, rows);
  return renderText(input, plan, scenarios, rows);
}

function main(argv: string[]): number {
  const [command, ...rest] = argv;
  const flag = (name: string): string | undefined => {
    const i = rest.indexOf(name);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  try {
    if (command === "eval") {
      const gates = runEval();
      for (const g of gates) console.log(`${g.pass ? "PASS" : "FAIL"} ${g.name}${g.detail ? ` (${g.detail})` : ""}`);
      const passed = gates.filter((g) => g.pass).length;
      console.log(`Evaluation ${passed} of ${gates.length} gates passed`);
      return passed === gates.length ? 0 : 1;
    }
    if (command === "demo") {
      console.log(render(sampleInput(), flag("--format") ?? "text"));
      return 0;
    }
    if (command === "rank") {
      const file = flag("--file");
      if (!file) {
        console.error("rank needs --file path to a roadmap JSON file");
        return 2;
      }
      const input = parseRoadmapJson(readFileSync(file, "utf8"));
      const out = flag("--out");
      if (out) {
        mkdirSync(out, { recursive: true });
        writeFileSync(join(out, "roadmap.md"), render(input, "markdown"));
        writeFileSync(join(out, "roadmap.html"), render(input, "html"));
        writeFileSync(join(out, "roadmap.json"), render(input, "json"));
        console.log(`Wrote roadmap.md, roadmap.html, roadmap.json to ${out}`);
      } else {
        console.log(render(input, flag("--format") ?? "text"));
      }
      return 0;
    }
    console.error("Usage: roadmaprank demo | eval | rank --file roadmap.json [--format text|markdown|html|json] [--out dir]");
    return 2;
  } catch (err) {
    if (err instanceof Refusal) {
      console.error("Refused input:");
      for (const p of err.problems) console.error(`- ${p}`);
      return 2;
    }
    throw err;
  }
}

process.exit(main(process.argv.slice(2)));
