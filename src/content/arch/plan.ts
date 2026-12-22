import type { DayPlan } from "../types";

/**
 * Architect – Foundations: 27 study days, then the exam.
 * 19 study days weighted by the blueprint (D1 27% → 5 days, D3 and D4 20% → 4 each, D2 18% → 3,
 * D5 15% → 3), three checkpoints, three mock exams (4 scenarios of 6, like the real form),
 * the guide's own sample questions, and a light last day.
 */
export const PLAN: DayPlan[] = [
  { day: 1, kind: "study", title: "The agentic loop", domains: [1], objectives: ["1.1"], focus: "stop_reason drives the loop: continue on tool_use, stop on end_turn. Tool results go back into history. The anti-patterns the exam names." },
  { day: 2, kind: "study", title: "Coordinator and subagents", domains: [1], objectives: ["1.2", "1.3"], focus: "Hub-and-spoke orchestration, isolated subagent context, explicit context passing, parallel Task calls, goals over procedures." },
  { day: 3, kind: "study", title: "Enforcement, hooks and handoffs", domains: [1], objectives: ["1.4", "1.5"], focus: "Programmatic prerequisites vs prompt guidance. Hooks that block or normalize. A handoff summary a human can act on." },
  { day: 4, kind: "study", title: "Decomposing the work", domains: [1], objectives: ["1.6"], focus: "Prompt chaining for predictable work, adaptive decomposition for open-ended work, per-file passes plus an integration pass." },
  { day: 5, kind: "study", title: "Sessions: resume, fork, or start fresh", domains: [1], objectives: ["1.7"], focus: "Named sessions and --resume, fork_session for divergent approaches, and when a fresh session with a summary is more reliable." },
  { day: 6, kind: "study", title: "Tool interfaces", domains: [2], objectives: ["2.1"], focus: "Descriptions are how the model picks a tool. Differentiate, rename and split overlapping tools." },
  { day: 7, kind: "study", title: "Tool errors, tool sets and tool_choice", domains: [2], objectives: ["2.2", "2.3"], focus: "Structured errors the agent can act on, few well-scoped tools per agent, and auto / any / forced tool choice." },
  { day: 8, kind: "study", title: "MCP servers and built-in tools", domains: [2], objectives: ["2.4", "2.5"], focus: ".mcp.json and scopes, environment variable expansion, resources vs tools; Grep, Glob, Read, Write, Edit, Bash." },
  { day: 9, kind: "checkpoint", title: "Checkpoint · Domains 1–2", domains: [1, 2], objectives: ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "2.1", "2.2", "2.3", "2.4", "2.5"], focus: "A timed mini-mock on two scenarios. Your misses become tomorrow's recall." },
  { day: 10, kind: "study", title: "CLAUDE.md, organized", domains: [3], objectives: ["3.1"], focus: "User, project and directory levels, @import, .claude/rules/, and why an instruction isn't loading. When to use a permission rule or a hook instead." },
  { day: 11, kind: "study", title: "Commands, skills and path rules", domains: [3], objectives: ["3.2", "3.3"], focus: "Project vs user scope, SKILL.md frontmatter (context: fork, allowed-tools, argument-hint), and rules that load only for matching paths." },
  { day: 12, kind: "study", title: "Plan mode and iterative refinement", domains: [3], objectives: ["3.4", "3.5"], focus: "When to plan first and when to just edit. Examples, tests and the interview pattern to converge faster." },
  { day: 13, kind: "study", title: "Claude Code in CI/CD", domains: [3], objectives: ["3.6"], focus: "-p, structured output, project context for CI, a separate reviewer, turn and budget limits, system prompt flags and REVIEW.md." },
  { day: 14, kind: "study", title: "Explicit criteria and few-shot examples", domains: [4], objectives: ["4.1", "4.2"], focus: "Categorical criteria beat 'be conservative'. Targeted examples for the ambiguous cases." },
  { day: 15, kind: "study", title: "Structured output by design", domains: [4], objectives: ["4.3"], focus: "tool_use with JSON schemas, tool_choice, required vs optional vs nullable, enums with 'other'. What a schema can't guarantee." },
  { day: 16, kind: "study", title: "Validation and retry loops", domains: [4], objectives: ["4.4"], focus: "Retry with the specific error; know when a retry can't help. Self-correction checks inside the schema." },
  { day: 17, kind: "study", title: "Batches and multi-pass review", domains: [4], objectives: ["4.5", "4.6"], focus: "When the Message Batches API fits, custom_id and failure handling; independent reviewers and per-file plus cross-file passes." },
  { day: 18, kind: "checkpoint", title: "Checkpoint · Domains 3–4", domains: [3, 4], objectives: ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "4.1", "4.2", "4.3", "4.4", "4.5", "4.6"], focus: "A timed mini-mock on two scenarios. Your misses become tomorrow's recall." },
  { day: 19, kind: "study", title: "Keeping the facts; knowing when to escalate", domains: [5], objectives: ["5.1", "5.2"], focus: "What summaries and sliding windows lose, lost-in-the-middle, trimming tool output, the cost of tool definitions; explicit escalation criteria." },
  { day: 20, kind: "study", title: "Errors across agents; big codebases", domains: [5], objectives: ["5.3", "5.4"], focus: "Structured error context and partial results; scratchpads, subagents and /compact for long explorations." },
  { day: 21, kind: "study", title: "Human review and provenance", domains: [5], objectives: ["5.5", "5.6"], focus: "Stratified sampling and calibrated confidence; claim-to-source mapping, conflicts and gaps in a synthesis." },
  { day: 22, kind: "checkpoint", title: "Checkpoint · Domain 5 and review", domains: [5, 1, 2, 3, 4], objectives: ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6"], focus: "A timed mini-mock on Domain 5 with a few questions from earlier domains." },
  { day: 23, kind: "mock", title: "Full mock exam", domains: [1, 2, 3, 4, 5], objectives: [], focus: "60 questions · 120 minutes · 4 scenarios of 6, like the real form. Review every miss the same day." },
  { day: 24, kind: "mock", title: "Mock exam · two halves", domains: [1, 2, 3, 4, 5], objectives: [], focus: "30 + 30 questions, 60 minutes each, on a different set of four scenarios." },
  { day: 25, kind: "mock", title: "Final mock · two halves", domains: [1, 2, 3, 4, 5], objectives: [], focus: "30 + 30 questions. By now every scenario has appeared twice." },
  { day: 26, kind: "mock", title: "The guide's own sample questions", domains: [1, 2, 3, 4, 5], objectives: [], focus: "The 12 official sample questions, untimed, pressure off. Read every rationale: this is the exam's own voice." },
  { day: 27, kind: "rest", title: "Light recall, then rest", domains: [1, 2, 3, 4, 5], objectives: [], focus: "Clear the cards that are due, skim your misses, stop early. The exam is tomorrow." },
];
export const STUDY_DAYS = 19;
export const TOTAL_DAYS = 27;
