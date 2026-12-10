import type { Domain, Objective } from "../blueprint";

/** Exam blueprint — CCAR-F Exam Guide v1.1 (effective November 2026). Objectives are the guide's task statements. */
export const DOMAINS: Domain[] = [
  { id: 1, name: "Agentic Architecture & Orchestration", short: "Agents", weight: 27, hue: "var(--d1)" },
  { id: 2, name: "Tool Design & MCP Integration", short: "Tools & MCP", weight: 18, hue: "var(--d8)" },
  { id: 3, name: "Claude Code Configuration & Workflows", short: "Claude Code", weight: 20, hue: "var(--d3)" },
  { id: 4, name: "Prompt Engineering & Structured Output", short: "Prompts & Output", weight: 20, hue: "var(--d6)" },
  { id: 5, name: "Context Management & Reliability", short: "Context", weight: 15, hue: "var(--d4)" },
];

export const OBJECTIVES: Objective[] = [
  { id: "1.1", domain: 1, name: "Agentic loops", measures: "Design and implement agentic loops for autonomous task execution: stop_reason control flow, tool results appended to history, model-driven decisions; avoid parsing text, arbitrary iteration caps as the primary stop, or text-as-completion signals." },
  { id: "1.2", domain: 1, name: "Coordinator–subagent orchestration", measures: "Orchestrate multi-agent systems with coordinator-subagent (hub-and-spoke) patterns: decomposition, delegation, aggregation, dynamic subagent selection, iterative refinement, all communication through the coordinator." },
  { id: "1.3", domain: 1, name: "Subagent invocation and context passing", measures: "Configure subagent invocation, context passing, and spawning: the Task tool and allowedTools, explicit context in the prompt, AgentDefinition, parallel Task calls in one response, goals over procedures." },
  { id: "1.4", domain: 1, name: "Enforcement and handoff patterns", measures: "Implement multi-step workflows with enforcement and handoff patterns: programmatic prerequisites vs prompt guidance, structured handoff summaries for human escalation." },
  { id: "1.5", domain: 1, name: "Agent SDK hooks", measures: "Apply Agent SDK hooks for tool call interception and data normalization: PostToolUse to normalize results, interception to block policy violations, hooks over prompts when compliance must be guaranteed." },
  { id: "1.6", domain: 1, name: "Task decomposition strategies", measures: "Design task decomposition strategies for complex workflows: prompt chaining vs dynamic adaptive decomposition, per-file passes plus a cross-file integration pass." },
  { id: "1.7", domain: 1, name: "Session state, resumption, forking", measures: "Manage session state, resumption, and forking: --resume with named sessions, fork_session, resuming vs starting fresh with a structured summary, telling a resumed session what changed." },
  { id: "2.1", domain: 2, name: "Tool interface design", measures: "Design effective tool interfaces with clear descriptions and boundaries: descriptions drive selection; differentiate, rename, split overlapping tools; system prompt wording affects selection." },
  { id: "2.2", domain: 2, name: "Structured error responses", measures: "Implement structured error responses for MCP tools: isError, error categories (transient, validation, business, permission), retryable flags, local recovery, access failure vs valid empty result." },
  { id: "2.3", domain: 2, name: "Tool distribution and tool_choice", measures: "Distribute tools appropriately across agents and configure tool choice: too many tools degrade selection, scoped access per role, tool_choice auto / any / forced." },
  { id: "2.4", domain: 2, name: "MCP server integration", measures: "Integrate MCP servers into Claude Code and agent workflows: project (.mcp.json) vs user scope, environment variable expansion, resources vs tools, community servers vs custom." },
  { id: "2.5", domain: 2, name: "Built-in tools", measures: "Select and apply built-in tools (Read, Write, Edit, Bash, Grep, Glob) effectively: Grep for content, Glob for paths, Read/Write/Edit for files, incremental exploration." },
  { id: "3.1", domain: 3, name: "CLAUDE.md hierarchy", measures: "Configure CLAUDE.md files with appropriate hierarchy, scoping, and modular organization: user / project / directory levels, @import, .claude/rules/, /memory." },
  { id: "3.2", domain: 3, name: "Custom commands and skills", measures: "Create and configure custom slash commands and skills: project vs user scope, SKILL.md frontmatter (context: fork, allowed-tools, argument-hint), skills vs CLAUDE.md." },
  { id: "3.3", domain: 3, name: "Path-specific rules", measures: "Apply path-specific rules for conditional convention loading: .claude/rules/ with YAML frontmatter paths and glob patterns vs directory CLAUDE.md files." },
  { id: "3.4", domain: 3, name: "Plan mode vs direct execution", measures: "Determine when to use plan mode vs direct execution: complexity, architectural decisions, multi-file changes vs well-scoped edits; the Explore subagent." },
  { id: "3.5", domain: 3, name: "Iterative refinement", measures: "Apply iterative refinement techniques for progressive improvement: concrete input/output examples, test-driven iteration, the interview pattern, batching vs sequencing issues." },
  { id: "3.6", domain: 3, name: "CI/CD integration", measures: "Integrate Claude Code into CI/CD pipelines: -p / --print, --output-format json, --json-schema, CLAUDE.md for CI context, independent review instances." },
  { id: "4.1", domain: 4, name: "Explicit criteria", measures: "Design prompts with explicit criteria to improve precision and reduce false positives: specific categorical criteria over vague instructions; false positives erode trust." },
  { id: "4.2", domain: 4, name: "Few-shot prompting", measures: "Apply few-shot prompting to improve output consistency and quality: targeted examples for ambiguous cases, format demonstration, generalization to novel patterns." },
  { id: "4.3", domain: 4, name: "Structured output with tools and schemas", measures: "Enforce structured output using tool use and JSON schemas: tool_use for schema compliance, tool_choice, required vs optional vs nullable fields, enums with other + detail; syntax vs semantic errors." },
  { id: "4.4", domain: 4, name: "Validation, retry and feedback loops", measures: "Implement validation, retry, and feedback loops for extraction quality: retry with the specific error, when retries cannot help, detected_pattern fields, self-correction checks." },
  { id: "4.5", domain: 4, name: "Batch processing", measures: "Design efficient batch processing strategies: Message Batches API (50% savings, up to 24 hours, custom_id, no multi-turn tool calling), latency tolerance, failure handling." },
  { id: "4.6", domain: 4, name: "Multi-instance and multi-pass review", measures: "Design multi-instance and multi-pass review architectures: independent review instances over self-review, per-file plus cross-file passes, confidence-based routing." },
  { id: "5.1", domain: 5, name: "Conversation context preservation", measures: "Manage conversation context to preserve critical information across long interactions: progressive summarization risks, lost-in-the-middle, trimming tool outputs, persistent case facts." },
  { id: "5.2", domain: 5, name: "Escalation and ambiguity resolution", measures: "Design effective escalation and ambiguity resolution patterns: explicit escalation criteria, honoring a customer's request for a human, policy gaps, sentiment is not complexity." },
  { id: "5.3", domain: 5, name: "Error propagation across agents", measures: "Implement error propagation strategies across multi-agent systems: structured error context, access failure vs empty result, partial results, neither silent suppression nor whole-workflow termination." },
  { id: "5.4", domain: 5, name: "Context in large codebase exploration", measures: "Manage context effectively in large codebase exploration: context degradation, scratchpad files, subagent delegation, structured state for crash recovery, /compact." },
  { id: "5.5", domain: 5, name: "Human review and confidence calibration", measures: "Design human review workflows and confidence calibration: aggregate accuracy hides segments, stratified sampling, field-level confidence calibrated on labeled sets." },
  { id: "5.6", domain: 5, name: "Provenance and uncertainty", measures: "Preserve information provenance and handle uncertainty in multi-source synthesis: claim-source mappings, conflict annotation, temporal data, coverage gaps." },
];
