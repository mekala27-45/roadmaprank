import { parseRoadmap } from "./validate.ts";
import type { RoadmapInput } from "./types.ts";

export const SAMPLE = {
  name: "Northwind product roadmap",
  quarters: [
    { id: "2027-Q1", capacity: 24 },
    { id: "2027-Q2", capacity: 24 },
    { id: "2027-Q3", capacity: 20 },
  ],
  weights: { rice: 0.35, wsjf: 0.3, kano: 0.15, moscow: 0.2 },
  items: [
    { id: "sso", title: "SAML single sign-on", theme: "enterprise", reach: 800, impact: 2, confidence: 0.9, effort: 8, businessValue: 13, timeCriticality: 8, riskReduction: 8, jobSize: 8, kano: "must-be", kanoCounts: { attractive: 4, performance: 18, mustBe: 62, indifferent: 16 }, moscow: "must", dependsOn: [] },
    { id: "audit-log", title: "Audit log export", theme: "enterprise", reach: 600, impact: 1.5, confidence: 0.85, effort: 6, businessValue: 8, timeCriticality: 5, riskReduction: 13, jobSize: 5, kano: "must-be", moscow: "must", dependsOn: ["sso"] },
    { id: "onboarding", title: "Onboarding revamp", theme: "growth", reach: 5000, impact: 2, confidence: 0.7, effort: 10, businessValue: 13, timeCriticality: 5, riskReduction: 3, jobSize: 13, kano: "attractive", kanoCounts: { attractive: 48, performance: 22, mustBe: 6, indifferent: 24 }, moscow: "should", dependsOn: [] },
    { id: "offline", title: "Mobile offline mode", theme: "mobile", reach: 3500, impact: 2, confidence: 0.6, effort: 13, businessValue: 8, timeCriticality: 3, riskReduction: 5, jobSize: 13, kano: "attractive", moscow: "should", dependsOn: [] },
    { id: "search", title: "Search relevance upgrade", theme: "core", reach: 9000, impact: 1.5, confidence: 0.8, effort: 8, businessValue: 13, timeCriticality: 8, riskReduction: 3, jobSize: 8, kano: "performance", moscow: "should", dependsOn: [] },
    { id: "dunning", title: "Billing dunning flows", theme: "revenue", reach: 1200, impact: 3, confidence: 0.9, effort: 5, businessValue: 13, timeCriticality: 13, riskReduction: 8, jobSize: 5, kano: "performance", moscow: "must", dependsOn: [] },
    { id: "rate-limits", title: "API rate limit controls", theme: "platform", reach: 2000, impact: 1, confidence: 0.8, effort: 3, businessValue: 5, timeCriticality: 5, riskReduction: 8, jobSize: 3, kano: "performance", moscow: "could", dependsOn: [] },
    { id: "dark-mode", title: "Dark mode", theme: "delight", reach: 7000, impact: 0.5, confidence: 0.95, effort: 2, businessValue: 3, timeCriticality: 1, riskReduction: 1, jobSize: 2, kano: "attractive", moscow: "could", dependsOn: [] },
    { id: "summaries", title: "Smart thread summaries", theme: "core", reach: 4000, impact: 2, confidence: 0.45, effort: 8, businessValue: 13, timeCriticality: 3, riskReduction: 2, jobSize: 8, kano: "attractive", moscow: "should", dependsOn: ["search"] },
    { id: "data-export", title: "Workspace data export", theme: "enterprise", reach: 900, impact: 2, confidence: 0.9, effort: 4, businessValue: 8, timeCriticality: 8, riskReduction: 5, jobSize: 5, kano: "must-be", moscow: "must", dependsOn: ["audit-log"] },
    { id: "legacy-reports", title: "Legacy report builder", theme: "core", reach: 300, impact: 0.5, confidence: 0.9, effort: 6, businessValue: 2, timeCriticality: 1, riskReduction: 1, jobSize: 8, kano: "indifferent", moscow: "wont", dependsOn: [] },
    { id: "perf-dashboard", title: "Performance dashboard", theme: "platform", reach: 1500, impact: 1, confidence: 0.75, effort: 4, businessValue: 5, timeCriticality: 3, riskReduction: 5, jobSize: 5, kano: "performance", moscow: "could", dependsOn: [] },
  ],
};

export function sampleInput(): RoadmapInput {
  return parseRoadmap(SAMPLE);
}
