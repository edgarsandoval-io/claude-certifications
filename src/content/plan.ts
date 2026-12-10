import type { DayPlan } from "./types";
import { isArch } from "./track";
import * as arch from "./arch/plan";

/**
 * 17 study days (weighted by the blueprint) + 3 mock days.
 * D2 (20%) and D1 (17%) get the most days; D3 and D7 (8%) one each.
 * Checkpoints on day 9 and 17 re-test earlier material under exam conditions.
 */
const DEV_PLAN: DayPlan[] = [
  { day: 1, kind: "study", title: "Workflow or agent?", domains: [1], objectives: ["1.1"], focus: "Choose the simplest architecture that meets the requirement. Orchestrators, subagents, and where the agent runs." },
  { day: 2, kind: "study", title: "The Agent SDK and its hooks", domains: [1], objectives: ["1.2"], focus: "query(), the agent loop, permissions, and hooks that make required actions deterministic." },
  { day: 3, kind: "study", title: "Diagnosing agents", domains: [1], objectives: ["1.3", "1.2"], focus: "Loop termination, subagent isolation, memory, and the context window. Read a trace, name the missing pattern." },
  { day: 4, kind: "study", title: "Messages API: the request", domains: [2], objectives: ["2.1"], focus: "Messages, content blocks, the tool-use round trip, tool_choice, and stop reasons." },
  { day: 5, kind: "study", title: "Messages API: the response", domains: [2], objectives: ["2.1"], focus: "Streaming events, thinking and effort, structured output, vision, caching basics, realtime vs batch." },
  { day: 6, kind: "study", title: "Integration resilience", domains: [2], objectives: ["2.4"], focus: "Error classes and the recovery each one deserves. Terminal stream events. Files API ingestion." },
  { day: 7, kind: "study", title: "Boundaries & configuration", domains: [2], objectives: ["2.2", "2.3"], focus: "What crosses the application boundary, surfaces, sessions; CLAUDE.md, settings, pinning, prompt versioning, CI." },
  { day: 8, kind: "study", title: "Claude Code", domains: [3], objectives: ["3.1", "3.2"], focus: "Operating Claude Code and choosing between Skill, plugin, rules, hook, subagent, and slash command." },
  { day: 9, kind: "checkpoint", title: "Checkpoint · Domains 1–3", domains: [1, 2, 3], objectives: ["1.1", "1.2", "1.3", "2.1", "2.2", "2.3", "2.4", "3.1", "3.2"], focus: "A timed mini-mock at the real exam's pace. Your misses become tomorrow's recall." },
  { day: 10, kind: "study", title: "How generation works", domains: [5], objectives: ["5.1", "5.2"], focus: "Tokens, sampling, adaptive thinking and effort; picking a tier and surviving model releases." },
  { day: 11, kind: "study", title: "Cost: find the driver", domains: [5], objectives: ["5.3"], focus: "Read usage data, find the dominant cost, place cache breakpoints, batch, budgets — and quantify the win." },
  { day: 12, kind: "study", title: "Context & prompt revision", domains: [6], objectives: ["6.1", "6.2"], focus: "Bloat and drift in long sessions; revising a prompt against a regression eval and keeping it fixed." },
  { day: 13, kind: "study", title: "Structure & grounding", domains: [6], objectives: ["6.3", "6.4"], focus: "Strict schemas, validation and defensive parsing; grounded answers with citations and an honest 'not found'." },
  { day: 14, kind: "study", title: "Evals & failure modes", domains: [4], objectives: ["4.1", "4.2"], focus: "Golden sets, calibrated LLM judges, and diagnosing failure modes from traces." },
  { day: 15, kind: "study", title: "Security & safety", domains: [7], objectives: ["7.1", "7.2", "7.3"], focus: "Injection vs jailbreak, layered deterministic guardrails, least privilege, and keys that never leave their scope." },
  { day: 16, kind: "study", title: "Tools & MCP servers", domains: [8], objectives: ["8.1", "8.2"], focus: "Tool descriptions as the routing contract, response shaping, approvals; MCP primitives, transports, auth." },
  { day: 17, kind: "checkpoint", title: "Choosing the mechanism · Final checkpoint", domains: [8, 4, 5, 6, 7], objectives: ["8.3", "4.1", "4.2", "5.1", "5.2", "5.3", "6.1", "6.2", "6.3", "6.4", "7.1", "7.2", "7.3", "8.1", "8.2"], focus: "Built-in vs custom tools vs Skills vs MCP, then a timed checkpoint over Domains 4–8." },
  { day: 18, kind: "mock", title: "Full mock exam", domains: [1, 2, 3, 4, 5, 6, 7, 8], objectives: [], focus: "70 questions · 120 minutes · no pausing, exactly like the real exam. Builds stamina; review every miss the same day." },
  { day: 19, kind: "mock", title: "Mock exam · two halves", domains: [1, 2, 3, 4, 5, 6, 7, 8], objectives: [], focus: "35 + 35 questions, 60 minutes each. Target your weakest domains between halves." },
  { day: 20, kind: "mock", title: "Final mock · two halves", domains: [1, 2, 3, 4, 5, 6, 7, 8], objectives: [], focus: "Last run. Clear the bar with room to spare, then rest." },
];

/** The active path's plan (see track.ts). */
export const PLAN: DayPlan[] = isArch ? arch.PLAN : DEV_PLAN;
export const STUDY_DAYS = isArch ? arch.STUDY_DAYS : 17;
export const TOTAL_DAYS = PLAN.length;
export const MOCK_DAYS = PLAN.filter((d) => d.kind === "mock").length;
