import type { DomainId, ObjectiveId } from "./types";
import { isArch } from "./track";
import { DOMAINS as ARCH_DOMAINS, OBJECTIVES as ARCH_OBJECTIVES } from "./arch/blueprint";

/** Exam blueprint — CCDV-F Exam Guide v1.1 (effective Dec 7, 2026). */
export interface Domain {
  id: DomainId;
  name: string;
  short: string;
  weight: number; // % of scored items
  hue: string; // CSS var name — each domain keeps one quiet color everywhere in the app
}

const DEV_DOMAINS: Domain[] = [
  { id: 1, name: "Agents and Workflows", short: "Agents", weight: 17, hue: "var(--d1)" },
  { id: 2, name: "Applications and Integration", short: "Integration", weight: 20, hue: "var(--d2)" },
  { id: 3, name: "Claude Code", short: "Claude Code", weight: 8, hue: "var(--d3)" },
  { id: 4, name: "Eval, Testing, and Debugging", short: "Evals", weight: 10, hue: "var(--d4)" },
  { id: 5, name: "Model Selection and Optimization", short: "Models & Cost", weight: 12, hue: "var(--d5)" },
  { id: 6, name: "Prompt and Context Engineering", short: "Prompt & Context", weight: 15, hue: "var(--d6)" },
  { id: 7, name: "Security and Safety", short: "Security", weight: 8, hue: "var(--d7)" },
  { id: 8, name: "Tools and MCP", short: "Tools & MCP", weight: 10, hue: "var(--d8)" },
];

export interface Objective {
  id: ObjectiveId;
  domain: DomainId;
  name: string;
  measures: string;
}

const DEV_OBJECTIVES: Objective[] = [
  { id: "1.1", domain: 1, name: "Architecture and Runtime Selection", measures: "Whether a workflow or an agentic architecture fits the business requirements, error tolerance, and audit constraints; orchestrator/subagent decomposition; self-hosted harness vs managed, sandboxed runtime." },
  { id: "1.2", domain: 1, name: "Agent SDK Construction and Hooks", measures: "Building and correcting Agent SDK agent definitions, custom loops and harnesses, and hook configurations so required actions execute deterministically rather than at the model's discretion." },
  { id: "1.3", domain: 1, name: "Agent Pattern Diagnosis", measures: "Reading a trace of a misbehaving agent to identify the missing or misapplied pattern: loop termination, subagent isolation, memory, context-window management." },
  { id: "2.1", domain: 2, name: "Messages API Mechanics", measures: "Message structure, tool use, streaming, vision, thinking, prompt caching, structured output, stop reasons; realtime vs batch." },
  { id: "2.2", domain: 2, name: "Application Boundary and Surface Behavior", measures: "How Claude interprets instructions on different surfaces, what crosses the application boundary, and whether schema and session decisions meet requirements." },
  { id: "2.3", domain: 2, name: "Configuration and SDLC Integration", measures: "CLAUDE.md, settings.json, model version pinning, prompt versioning, plugin dependencies, CI integration; how a config change affects each environment." },
  { id: "2.4", domain: 2, name: "Integration Resilience", measures: "Mishandled streaming / terminal events, retry and fallback logic that ignores error classes (rate limit, overloaded, invalid request, timeout), faulty Files API ingestion." },
  { id: "3.1", domain: 3, name: "Claude Code Operation", measures: "CLI, desktop, IDE, web, mobile; session management, CLAUDE.md hierarchy and precedence, settings.json, permission modes, headless and streaming modes, built-in commands." },
  { id: "3.2", domain: 3, name: "Customization and Extension", measures: "Choosing Skill, plugin, Rules file, hook, subagent, or slash command for a repeatable team workflow; authoring and packaging it for distribution." },
  { id: "4.1", domain: 4, name: "Evaluation Design", measures: "LLM-as-judge calibrated against human labels, golden sets, regression tests, behavioral checks, defensible metrics." },
  { id: "4.2", domain: 4, name: "Failure-Mode Diagnosis", measures: "Hallucination, refusal, under-acting, context loss, format drift, inconsistency; integration layer vs model output; recover the cause, not the symptom." },
  { id: "5.1", domain: 5, name: "Generation Mechanics and Model Options", measures: "Tokens, context windows, sampling and non-determinism, adaptive thinking and effort levels — predict, explain, control behavior." },
  { id: "5.2", domain: 5, name: "Model Tier Selection and Release Planning", measures: "Tier options across quality, latency, cost vs binding constraints; planning for behavior change across releases with regression evals." },
  { id: "5.3", domain: 5, name: "Cost Diagnosis and Optimization", measures: "Find the dominant cost driver; prompt caching (single, layered, rolling breakpoints), batch, token budgets; quantify the impact." },
  { id: "6.1", domain: 6, name: "Context Management for Long-Running Sessions", measures: "Context bloat or drift; compaction, tool-output pruning, subagent isolation, criteria for a fresh session." },
  { id: "6.2", domain: 6, name: "Prompt Revision", measures: "Closing gaps exposed by regression evals: instruction clarity, system vs user placement, zero/one/multi-shot, output constraints, input sanitization." },
  { id: "6.3", domain: 6, name: "Structured Output and Defensive Parsing", measures: "Strict schema validation, response validation, defensive parsing of free-text fallbacks." },
  { id: "6.4", domain: 6, name: "Grounding and Source Citation", measures: "Answer from supplied documents, cite, return 'not found'; full-context vs retrieval by corpus size, cost, freshness." },
  { id: "7.1", domain: 7, name: "Prompt Injection and Jailbreak Defense", measures: "Exposure of agents processing untrusted content; layered mitigations that prevent leakage and unintended actions without breaking the agent." },
  { id: "7.2", domain: 7, name: "Deterministic Guardrails and Least Privilege", measures: "Guardrail layering, least privilege, hooks as deterministic enforcement so destructive actions cannot execute even under adversarial instruction." },
  { id: "7.3", domain: 7, name: "API Key and Credential Handling", measures: "Server-side proxying, workspace-scoped vs admin keys, environment separation, rotation, access monitoring." },
  { id: "8.1", domain: 8, name: "Tool Design and Response Shaping", measures: "Schema, a description that drives correct invocation, minimal actionable results, error handling, execution side, approval pattern, tool-set performance." },
  { id: "8.2", domain: 8, name: "MCP Server Development and Integration", measures: "Resources, tools, prompts; stdio vs HTTP transport; authentication." },
  { id: "8.3", domain: 8, name: "Capability Mechanism Selection", measures: "Built-in tools vs custom tools vs Skills vs MCP: where the capability lives, who maintains it, how Claude discovers and invokes it." },
];

/** The active path's blueprint (see track.ts). */
export const DOMAINS: Domain[] = isArch ? ARCH_DOMAINS : DEV_DOMAINS;
export const OBJECTIVES: Objective[] = isArch ? ARCH_OBJECTIVES : DEV_OBJECTIVES;

export const objectiveById = (id: ObjectiveId) => OBJECTIVES.find((o) => o.id === id)!;
export const domainById = (id: DomainId) => DOMAINS.find((d) => d.id === id)!;
export const domainOf = (objective: ObjectiveId) => Number(objective.split(".")[0]) as DomainId;
