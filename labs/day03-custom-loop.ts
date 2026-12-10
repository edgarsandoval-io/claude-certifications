/**
 * Lab 03 · A hand-written agent loop with honest termination
 *
 * This is the reason–act–observe loop the Agent SDK runs for you, written by hand against
 * the Messages API. The task needs three DEPENDENT lookups (each needs the previous result),
 * so they can't be parallelized. MAX_TURNS is deliberately too small.
 *
 * Watch two things: how every stop_reason is handled explicitly, and what the harness does
 * when it hits the cap — it reports "incomplete" instead of passing off partial work as done.
 *
 * Run from the app, or: npx tsx labs/day03-custom-loop.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const MAX_TURNS = 3; // ← try 5 after your first run
const client = new Anthropic();

// A tiny fake backend. Note the results are SHAPED: only the fields the model needs.
const ORDERS: Record<string, { customer_id: string; placed: string }> = {
  "A-100": { customer_id: "C-7", placed: "2026-11-02" },
  "A-131": { customer_id: "C-7", placed: "2026-11-20" },
};
const SHIPMENTS: Record<string, string> = { "A-131": "in transit, ETA Dec 3" };

function runTool(name: string, input: Record<string, string>): { content: string; is_error?: boolean } {
  switch (name) {
    case "get_order": {
      const o = ORDERS[input.order_id];
      return o ? { content: JSON.stringify(o) } : { content: `No order ${input.order_id}. IDs look like A-123.`, is_error: true };
    }
    case "list_orders":
      return { content: JSON.stringify(Object.keys(ORDERS).filter((id) => ORDERS[id].customer_id === input.customer_id)) };
    case "get_shipment":
      return { content: SHIPMENTS[input.order_id] ?? "no shipment yet" };
    default:
      return { content: `Unknown tool ${name}`, is_error: true };
  }
}

const tools: Anthropic.Tool[] = [
  { name: "get_order", description: "Get one order by its order ID (format A-123). Returns customer_id and placed date.", input_schema: { type: "object", properties: { order_id: { type: "string" } }, required: ["order_id"] } },
  { name: "list_orders", description: "List all order IDs for a customer ID (format C-1).", input_schema: { type: "object", properties: { customer_id: { type: "string" } }, required: ["customer_id"] } },
  { name: "get_shipment", description: "Get the shipping status for an order ID.", input_schema: { type: "object", properties: { order_id: { type: "string" } }, required: ["order_id"] } },
];

const messages: Anthropic.MessageParam[] = [
  { role: "user", content: "Order A-100 belongs to a customer. Find that customer's OTHER order and tell me its shipping status." },
];

let outcome = "incomplete: hit MAX_TURNS before the task finished";
for (let turn = 1; turn <= MAX_TURNS; turn++) {
  const response = await client.messages.create({ model: "claude-haiku-5-5", max_tokens: 4096, tools, messages });
  const calls = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  console.log(`turn ${turn}: stop_reason=${response.stop_reason}${calls.length ? ` · tools: ${calls.map((c) => `${c.name}(${JSON.stringify(c.input)})`).join(", ")}` : ""}`);

  // Always append the FULL assistant content (thinking blocks included), unmodified.
  messages.push({ role: "assistant", content: response.content });

  if (response.stop_reason === "end_turn") {
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    outcome = `complete → ${text.trim()}`;
    break;
  }
  if (response.stop_reason === "refusal") { outcome = "stopped: refusal"; break; }
  if (response.stop_reason === "max_tokens") { outcome = "stopped: output truncated (max_tokens) — never execute a truncated tool call"; break; }
  if (response.stop_reason === "pause_turn") continue; // server tool paused: re-send to resume

  // Anything else that is not tool_use (stop_sequence, model_context_window_exceeded, a future value)
  // gets its own explicit exit. "Not end_turn" is not a state.
  if (response.stop_reason !== "tool_use") { outcome = `stopped: unhandled stop_reason ${response.stop_reason}`; break; }

  // stop_reason === "tool_use": run every call, return ALL results in ONE user message.
  const results: Anthropic.ToolResultBlockParam[] = calls.map((c) => ({
    type: "tool_result",
    tool_use_id: c.id, // must match the call it answers
    ...runTool(c.name, c.input as Record<string, string>),
  }));
  messages.push({ role: "user", content: results });
}

console.log(`\nOUTCOME: ${outcome}`);
