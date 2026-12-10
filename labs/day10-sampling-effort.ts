/**
 * Lab 10 · Same prompt, different answers — and what effort costs
 *
 * Four tiny experiments on how generation behaves:
 *   Part 0 — count tokens BEFORE sending (model-specific, free, no inference; officially an estimate).
 *   Part 1 — one creative prompt, sent 5 times. Generation samples each token,
 *            so identical requests can diverge.
 *   Part 2 — an ambiguous ticket routed 5 times with a strict schema. The schema fixes
 *            the SHAPE of the answer; it can't fix an ambiguous DECISION.
 *   Part 3 — one arithmetic puzzle at effort "low" vs "high": tokens, latency, correctness.
 *
 * Notice what is NOT here: temperature / top_p / top_k. Current models reject them.
 * Your levers are the prompt, structured outputs, effort — and measurement.
 *
 * Run from the app, or: npx tsx labs/day10-sampling-effort.ts
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";
const N = 5;

// Responses can start with `thinking` blocks (adaptive thinking is on by default on Haiku 5.5),
// so read content by block TYPE, never by position.
const textOf = (m: Anthropic.Message) =>
  m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();

// ── Part 0 · Count, don't guess ────────────────────────────────────────────────────────
// Tokenizers are model-specific. countTokens runs no inference and costs nothing to speak of.
const CREATIVE = "Invent a name for a small neighborhood coffee shop. Reply with the name only.";
const counted = await client.messages.countTokens({
  model: MODEL,
  messages: [{ role: "user", content: CREATIVE }],
});
console.log(`\nPart 0 · countTokens: ${counted.input_tokens} input tokens for ${CREATIVE.length} characters.`);

// ── Part 1 · Same prompt, N times ──────────────────────────────────────────────────────
// Byte-identical requests, sent in parallel. Effort "low": a creative one-liner needs no deliberation.
console.log(`\nPart 1 · the same creative prompt, ${N} times`);
const runs = await Promise.all(
  Array.from({ length: N }, () =>
    client.messages.create({
      model: MODEL,
      max_tokens: 1024, // room for any thinking + a short answer (thinking counts toward max_tokens)
      output_config: { effort: "low" },
      messages: [{ role: "user", content: CREATIVE }],
    }),
  ),
);
const names = runs.map(textOf);
names.forEach((name, i) => console.log(`  run ${i + 1}: ${name}`));
console.log(`  → ${new Set(names).size} distinct answer(s) out of ${N}.`);
console.log(`  → usage.input_tokens on the real call: ${runs[0].usage.input_tokens} (compare with Part 0)`);

// ── Part 2 · Structured output fixes the shape, not the decision ──────────────────────
// The schema guarantees one of four queues every time. Whether it's the SAME queue
// depends on how ambiguous the input (and your routing rules) are.
console.log(`\nPart 2 · an ambiguous ticket, routed ${N} times with a strict schema`);
const Triage = z.object({ queue: z.enum(["billing", "technical", "account", "cancellation"]) });
const AMBIGUOUS = "I can't log in since yesterday and honestly I'm thinking about cancelling.";
const votes = await Promise.all(
  Array.from({ length: N }, async () => {
    const r = await client.messages.parse({
      model: MODEL,
      max_tokens: 1024,
      output_config: { effort: "low", format: zodOutputFormat(Triage) },
      messages: [{ role: "user", content: `Route this support ticket to one queue.\n<ticket>${AMBIGUOUS}</ticket>` }],
    });
    return r.parsed_output?.queue ?? "(unparsed)";
  }),
);
const tally: Record<string, number> = {};
for (const v of votes) tally[v] = (tally[v] ?? 0) + 1;
console.log("  votes:", tally);
console.log(
  Object.keys(tally).length > 1
    ? "  → the runs disagree: the input or the rules are ambiguous. Fix the rules, then re-measure."
    : "  → unanimous this time. Rerun once or twice — consistency is a rate, not a single observation.",
);

// ── Part 3 · Effort: how much work, at what cost ──────────────────────────────────────
// Ground truth computed in code, so correctness is checked, not eyeballed.
let truth = 0;
for (let n = 1; n <= 2000; n++) if ((n % 3 === 0 || n % 5 === 0) && n % 7 !== 0) truth++;
const PUZZLE =
  "How many integers from 1 to 2000 inclusive are divisible by 3 or by 5, but not by 7? " +
  "End your reply with a line of the form ANSWER: <number>.";

console.log(`\nPart 3 · one puzzle at effort low vs high (true answer: ${truth})`);
const rows: Array<Record<string, string | number | boolean>> = [];
for (const effort of ["low", "high"] as const) {
  const t0 = Date.now();
  const r = await client.messages.create({
    model: MODEL,
    max_tokens: 16000, // generous: we want to see natural thinking length, not a truncation
    output_config: { effort },
    messages: [{ role: "user", content: PUZZLE }],
  });
  const answer = textOf(r).match(/ANSWER:\s*([\d,]+)/)?.[1]?.replace(/,/g, "") ?? "?";
  rows.push({
    effort,
    output_tokens: r.usage.output_tokens, // thinking is billed here even though its text is omitted
    thinking_blocks: r.content.filter((b) => b.type === "thinking").length,
    ms: Date.now() - t0,
    answer,
    correct: Number(answer) === truth,
    stop_reason: r.stop_reason ?? "?",
  });
}
console.table(rows);
console.log("Effort trades tokens and latency for depth. Whether the trade pays is a measurement, per task.");
