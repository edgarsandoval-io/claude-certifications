import type { DistractorKind, PrincipleId } from "./types";

/**
 * The mindset. These are the reasoning moves the exam rewards, distilled from the blueprint
 * language ("deterministically rather than at the model's discretion", "addresses the cause
 * rather than the symptom", "without exposing any key beyond its intended scope"…) and from
 * the official sample rationales. Every scenario question is tagged with one of them.
 */
export interface Principle {
  id: PrincipleId;
  name: string;
  koan: string; // the short, memorable form
  meaning: string;
  tells: string[]; // phrases in a question stem that signal this principle is in play
}

export const PRINCIPLES: Principle[] = [
  {
    id: "deterministic",
    name: "Enforce what must happen",
    koan: "If it must happen, don't ask — enforce.",
    meaning: "When an action is required (or forbidden) regardless of what the model decides, put it in code: a hook, a permission rule, a harness step, a schema. A prompt instruction is a request; enforcement is a guarantee.",
    tells: ["must always", "must never", "every time", "required action", "even if instructed", "compliance", "audit"],
  },
  {
    id: "origin-layer",
    name: "Fix it where it originates",
    koan: "Repair the layer that broke.",
    meaning: "Locate the failure first — tool definition, harness code, prompt, model output — then fix that layer. Tool misuse is fixed in the tool's description and schema; a harness bug is fixed in code, not with prompting.",
    tells: ["traces show", "the handler", "the description reads", "the model calls the tool with"],
  },
  {
    id: "cause-not-symptom",
    name: "Treat the cause, not the symptom",
    koan: "A quieter symptom is not a cure.",
    meaning: "Prefer the change that removes the mechanism producing the failure over one that makes it less visible or less frequent.",
    tells: ["sometimes", "intermittently", "users report", "most directly fixes"],
  },
  {
    id: "detect-dont-hide",
    name: "Detect, don't hide",
    koan: "Make failure loud.",
    meaning: "A system that knows it failed (reads stop_reason, validates output, returns structured errors) beats one that fails less often but silently. Silent wrong-but-successful output is the worst failure.",
    tells: ["no error shown", "appears complete", "silently", "presented as"],
  },
  {
    id: "least-surface",
    name: "Least privilege, least surface",
    koan: "Give only what the task needs.",
    meaning: "Fewer, sharper tools; narrow permissions; scoped keys. Adding capability to make a symptom disappear usually adds risk and ambiguity.",
    tells: ["add a second tool", "grant access", "admin key", "broad permissions", "untrusted"],
  },
  {
    id: "simplest-architecture",
    name: "Simplest architecture that meets the need",
    koan: "Don't hire an agent for a recipe.",
    meaning: "Single call before workflow, workflow before agent. Use an agent only when the path can't be specified in advance and the value justifies cost, latency, and the harder audit story.",
    tells: ["fixed steps", "known sequence", "audit trail", "predictable", "open-ended", "can't be specified in advance"],
  },
  {
    id: "measure-first",
    name: "Measure before and after",
    koan: "What isn't measured is guessed.",
    meaning: "Identify the dominant cost driver from usage data, judge prompt changes against a fixed eval set, calibrate judges against human labels. Eyeballing a few outputs is not evidence.",
    tells: ["usage data shows", "regression", "golden set", "how would you know", "quantify"],
  },
  {
    id: "preserve-behavior",
    name: "Optimize without changing behavior",
    koan: "Cheaper must not mean different.",
    meaning: "The best optimization changes cost or latency without changing what the model sees or does (caching, batching). Shortening prompts, swapping tiers, or lowering effort are trade-offs that need an eval.",
    tells: ["without changing the model's behavior", "same output", "largest cost reduction"],
  },
  {
    id: "data-not-commands",
    name: "External content is data",
    koan: "Documents speak; they don't command.",
    meaning: "Anything the app didn't author — retrieved pages, files, tool results, user fields — is untrusted. Delimit it, never grant it authority, and enforce consequential actions outside the model.",
    tells: ["web page", "email", "document contains", "tool result says", "ignore previous instructions"],
  },
  {
    id: "isolate-context",
    name: "Isolate context",
    koan: "Each mind gets only what it needs.",
    meaning: "Delegate noisy, bounded work to a subagent with a fresh context and a scoped prompt; return only the result. Prune tool output; compact history; start fresh when the session has drifted.",
    tells: ["context grows", "forgets earlier", "long-running", "verbose tool output", "drift"],
  },
  {
    id: "match-error-class",
    name: "Match the recovery to the error class",
    koan: "Retry the weather, not the typo.",
    meaning: "Transient (429 rate limit, 529 overloaded, 5xx, timeouts) → retry with backoff. Permanent (400 invalid request, 401/403, 404) → fix the request or escalate. Reasoning errors → change prompt or context. Deterministic stops → handle, don't retry.",
    tells: ["retry", "backoff", "fallback", "error class", "429", "529", "400"],
  },
  {
    id: "ground-or-abstain",
    name: "Ground or abstain",
    koan: "Cite it, or say you can't.",
    meaning: "When answers must come from supplied documents, require citations and an explicit 'not found' path. Fluent confidence is not evidence of correctness.",
    tells: ["from the supplied documents", "cite", "hallucination", "not in the documents"],
  },
];

export const principleById = (id: PrincipleId) => PRINCIPLES.find((p) => p.id === id)!;

export const DISTRACTORS: Record<DistractorKind, { name: string; how: string }> = {
  "rarer-not-fixed": { name: "Makes it rarer", how: "Reduces how often the failure happens but neither fixes nor detects it." },
  "ask-nicely": { name: "Asks nicely", how: "Uses a prompt instruction where the requirement calls for enforcement." },
  "wider-surface": { name: "Widens the surface", how: "Adds tools, permissions, or scope so the symptom disappears — and new risk appears." },
  "wrong-layer": { name: "Wrong layer", how: "Changes a layer other than the one where the failure originates." },
  "changes-behavior": { name: "Changes behavior", how: "Saves cost or latency by changing what the model sees or does." },
  "wrong-error-class": { name: "Wrong error class", how: "Retries something deterministic, or gives up on something transient." },
  overbuilt: { name: "Overbuilt", how: "More architecture than the requirement needs." },
  underbuilt: { name: "Underbuilt", how: "Too little machinery to actually satisfy the requirement." },
  "plausible-myth": { name: "Plausible myth", how: "Sounds reasonable but misstates how the platform actually works." },
};
