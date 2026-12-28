# roadmaprank

Roadmap prioritization that refuses to hide behind one framework. Every item
is scored with RICE, WSJF, Kano, and MoSCoW at the same time, blended with
weights you choose, then fitted into quarter capacity with dependencies
respected. Scenario comparison shows how the rank moves when leadership
changes its mind about what matters, and sensitivity analysis shows which
ranks survive estimation error.

Live demo: https://mekala27-45.github.io/roadmaprank/

TypeScript, no dependencies, runs directly on Node 22 and 24.

## Quick start

```sh
node src/cli.ts demo
node src/cli.ts eval
node src/cli.ts rank --file examples/roadmap.json
node src/cli.ts rank --file examples/roadmap.json --format markdown
node src/cli.ts rank --file examples/roadmap.json --out reports
node --test
```

Exit codes: 0 ranked, 1 evaluation gate failure, 2 refused input with every
problem listed.

## Input

One JSON file with quarters, optional weights, and items:

```json
{
  "name": "Northwind product roadmap",
  "quarters": [{ "id": "2027-Q1", "capacity": 24 }],
  "weights": { "rice": 0.35, "wsjf": 0.3, "kano": 0.15, "moscow": 0.2 },
  "items": [
    {
      "id": "sso", "title": "SAML single sign-on", "theme": "enterprise",
      "reach": 800, "impact": 2, "confidence": 0.9, "effort": 8,
      "businessValue": 13, "timeCriticality": 8, "riskReduction": 8, "jobSize": 8,
      "kano": "must-be", "moscow": "must", "dependsOn": []
    }
  ]
}
```

Confidence accepts a fraction or a percent. Kano survey counts are optional;
when present, Better and Worse satisfaction coefficients are computed from
them. Weights normalize to one, so relative sizes are what count.

## How scoring works

- RICE is reach times impact times confidence divided by effort.
- WSJF is business value plus time criticality plus risk reduction, divided
  by job size.
- Kano maps must-be, performance, attractive, indifferent, and reverse to
  90, 70, 60, 20, and 0.
- MoSCoW maps must, should, could, and wont to 100, 70, 40, and 0.
- RICE and WSJF normalize onto 0 to 100 with a log scale against the best
  item, so one huge reach number cannot flatten every other difference.
- The composite is the weighted blend. Ties break by RICE, then smaller
  effort, then id, so output is deterministic.
- When RICE rank and WSJF rank disagree by a third of the list or more, the
  item is flagged contested. That disagreement is the conversation worth
  having, so it is surfaced instead of averaged away.

## How planning works

Items fill quarters greedily in rank order among those whose dependencies
are already placed. A dependency may share the quarter, sequenced ahead
inside it, but never lands later than the item that needs it. MoSCoW wont
items are excluded, dependents of unscheduled items are blocked and named,
and an item larger than every quarter is flagged oversized with a prompt to
split it. Unscheduled must items, low confidence items in the plan, and
quarters with no slack all produce warnings.

## Scenarios and sensitivity

Five weightings ship built in: balanced, growth, efficiency, delight, and
committed. Each reports the full order, the biggest movers against balanced,
and which items enter or leave the capacity plan. Sensitivity moves one
estimate at a time, effort and reach by 25 percent and confidence by 20
points in both directions, and reports the rank range each item can land in
plus the estimate that moves it most.

## Architecture

- `src/validate.ts` strict input parsing, every problem listed at once,
  dependency cycle detection.
- `src/score.ts` the four frameworks, normalization, contested flags.
- `src/plan.ts` capacity fill, dependency ordering, warnings, theme share.
- `src/scenario.ts` weight scenarios and one-at-a-time sensitivity.
- `src/report.ts` text, Markdown, escaped HTML, and JSON reports.
- `src/sample.ts` the Northwind sample roadmap used by the demo.
- `src/eval.ts` labeled evaluation gates.
- `src/cli.ts` demo, eval, and rank commands.

Design notes live in `docs/architecture.md`.

## Limits

- Greedy fill is explainable, not optimal. A knapsack solver could pack
  tighter, but nobody in a planning meeting can argue with a solver output.
- Effort and capacity share one unit. Mixed units across teams need
  normalization before the input file is written.
- Scores are only as honest as the estimates. Sensitivity ranges show where
  that matters most.

## Roadmap

- Capacity scenarios beside weight scenarios, plus and minus a team.
- Cost of delay curves for items with hard deadlines.
- Import from common planning exports.
