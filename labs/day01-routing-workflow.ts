/**
 * Lab 01 · A routing workflow
 *
 * The control flow below is written by YOU (the developer), not chosen by the model.
 * Claude does two narrow jobs — classify, then answer — and code decides everything else.
 * That is what makes a workflow predictable, cheap to reason about, and easy to audit.
 *
 * Run from the app, or: npx tsx labs/day01-routing-workflow.ts
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5"; // narrow, well-specified steps → the fast, cheap tier is enough

const tickets = [
  "I was charged twice for my March invoice. Can you refund one of them?",
  "The export button does nothing in Safari, it works in Chrome.",
  "Do you offer a discount for nonprofits?",
];

// Step 1 — classification with a strict schema: the router can only return one of three routes.
const Route = z.object({
  route: z.enum(["billing", "technical", "sales"]),
  confidence: z.enum(["high", "low"]),
});

// Step 2 — one specialized prompt per route. Adding a route = adding code, reviewed like code.
const HANDLERS: Record<z.infer<typeof Route>["route"], string> = {
  billing: "You are a billing specialist. Reply in 2 sentences. Never promise a refund; say a human will confirm.",
  technical: "You are a support engineer. Reply in 2 sentences with one concrete troubleshooting step.",
  sales: "You are a sales assistant. Reply in 2 sentences and point to the pricing page.",
};

type Step = { ticket: number; step: string; model: string; inTok: number; outTok: number; ms: number };
const trace: Step[] = [];

for (const [i, ticket] of tickets.entries()) {
  let t0 = Date.now();
  const classified = await client.messages.parse({
    model: MODEL,
    max_tokens: 1024,
    output_config: { effort: "low", format: zodOutputFormat(Route) },
    messages: [{ role: "user", content: `Classify this support ticket:\n<ticket>${ticket}</ticket>` }],
  });
  trace.push({ ticket: i + 1, step: "classify", model: MODEL, inTok: classified.usage.input_tokens, outTok: classified.usage.output_tokens, ms: Date.now() - t0 });

  const parsed = classified.parsed_output;
  // Defensive: the workflow, not the model, decides what happens when classification is unusable.
  const route = parsed && parsed.confidence === "high" ? parsed.route : "technical";
  if (!parsed || parsed.confidence === "low") console.log(`  ↳ ticket ${i + 1}: low confidence → code sends it to the default route`);

  t0 = Date.now();
  const reply = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    output_config: { effort: "low" },
    system: HANDLERS[route],
    messages: [{ role: "user", content: ticket }],
  });
  trace.push({ ticket: i + 1, step: `answer:${route}`, model: MODEL, inTok: reply.usage.input_tokens, outTok: reply.usage.output_tokens, ms: Date.now() - t0 });

  const text = reply.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  console.log(`\n#${i + 1} [${route}] ${ticket}\n   → ${text.trim()}`);
}

console.log("\n── Trace (this is your audit log) ──");
console.table(trace);
const calls = trace.length;
const tokens = trace.reduce((n, s) => n + s.inTok + s.outTok, 0);
console.log(`API calls: ${calls} · total tokens: ${tokens} · every path above was chosen by code.`);
