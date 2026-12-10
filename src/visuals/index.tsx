import type { ComponentType } from "react";
import { ContextIsolation, RuntimeSplit } from "./agents";
import { AutonomyLadder, WorkflowShapes } from "./shapes";
import { AgentLoop, ContextFill, LoopTermination, PermissionPipeline } from "./loop";
import { CachePrefix, CostBreakdown, ErrorClasses, SseTimeline, ToolRoundtrip } from "./api";
import { TierTriangle, TokenSampling } from "./models";
import { CapabilityMap, ClaudeMdHierarchy, ExtensionChooser, McpPrimitives } from "./platform";
import { EvalCalibration, GuardrailLayers } from "./quality";

/** Registry: concept.visual → interactive component. Unknown ids render nothing. */
type Registry = Record<string, { C: ComponentType; caption: string }>;

const BASE: Registry = {
  "autonomy-ladder": { C: AutonomyLadder, caption: "Climb only as far as the task forces you: every step up costs more and is less predictable." },
  "workflow-shapes": { C: WorkflowShapes, caption: "Switch shapes. Dotted-underlined terms in the text open the same diagrams." },
  "context-isolation": { C: ContextIsolation, caption: "Subagents keep the bulky reading out of the orchestrator's window; only short results come back." },
  "runtime-split": { C: RuntimeSplit, caption: "Self-hosted means you operate everything except the model; managed means Anthropic operates it and you write the configuration." },
  "agent-loop": { C: AgentLoop, caption: "The loop ends when the model needs no more tools or a cap stops it; the result message tells you which." },
  "permission-pipeline": { C: PermissionPipeline, caption: "A deny from a hook or a deny rule can never be overridden by a later, more permissive check." },
  "loop-termination": { C: LoopTermination, caption: "Every stop_reason gets its own branch, and your own cap guarantees the loop ends." },
  "context-fill": { C: ContextFill, caption: "Each technique frees space by giving something up, so pick the one whose loss you can afford." },
  "tool-roundtrip": { C: ToolRoundtrip, caption: "Claude only asks: your code runs the tool and answers every tool_use with a tool_result that carries the same id." },
  "sse-timeline": { C: SseTimeline, caption: "content_block_stop closes one block; only message_stop ends the response, and stop_reason arrives just before it." },
  "cache-prefix": { C: CachePrefix, caption: "A cache hit needs an identical prefix up to the breakpoint: stable content first, volatile content last." },
  "error-classes": { C: ErrorClasses, caption: "Transient errors get a retry with backoff; permanent ones get a fix — retrying them just repeats the failure." },
  "cost-breakdown": { C: CostBreakdown, caption: "Multiply before you optimize: the meter with the biggest tokens × rate decides which lever to pull." },
  "token-sampling": { C: TokenSampling, caption: "A peaked distribution gives consistent answers; a flat one means the input or the instructions are ambiguous." },
  "tier-triangle": { C: TierTriangle, caption: "The binding constraint removes candidates; the cheapest one left wins." },
  "claude-md-hierarchy": { C: ClaudeMdHierarchy, caption: "Every CLAUDE.md that applies is loaded and added up, broad to specific." },
  "extension-chooser": { C: ExtensionChooser, caption: "Choose by how it loads and who pulls the trigger." },
  "capability-map": { C: CapabilityMap, caption: "Built-in, custom tool and MCP server give Claude access; a Skill gives it know-how." },
  "mcp-primitives": { C: McpPrimitives, caption: "Claude decides to call a tool, the app attaches a resource, the user picks a prompt." },
  "eval-calibration": { C: EvalCalibration, caption: "Trust a judge only after its verdicts match human labels; a concrete rubric gets it there." },
  "guardrail-layers": { C: GuardrailLayers, caption: "Content handling and prompts lower the odds; only a gate in code makes the harmful action impossible." },
};

/**
 * Any file in this folder may also `export const registry: Registry = { id: { C, caption } }`;
 * those entries are merged in (and win over BASE), so a new figure needs no edit here.
 */
const extra = import.meta.glob<{ registry?: Registry }>("./*.tsx", { eager: true });
export const VISUALS: Registry = Object.assign({}, BASE, ...Object.values(extra).map((m) => m.registry ?? {}));
