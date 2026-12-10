/**
 * Architect Lab 01 · One trace, four stop rules
 *
 * A support agent (get_customer, lookup_order, process_refund, escalate_to_human) handles one
 * refund request in a hand-written agentic loop on the Messages API. The loop is driven the way
 * the exam guide keys it: continue while stop_reason is "tool_use", finish on "end_turn", and
 * append every tool result to the history so the model can reason about its next action.
 *
 * Then the SAME recorded trace is judged by the three anti-patterns the guide names:
 *   B · "the response contains text, so it must be the answer"
 *   C · "stop after N iterations" used as the primary stop (N = 2 here)
 *   D · "stop when the text sounds finished" (parsing natural language)
 *
 * The backend is strict on purpose: an order can only be looked up for a verified customer, and
 * a refund is only accepted for an order that was looked up in an EARLIER turn. So the model
 * needs at least three tool rounds before any money can move — that part is enforced by code.
 *
 * Run from the app, or: npx tsx labs/arch-day01-stop-signal.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";
const SAFETY_CAP = 10; // a backstop for runaway loops. It is NOT how this loop decides it is done.
const NAIVE_CAP = 2; // rule C: an arbitrary iteration cap used as the stop rule

// ── A tiny fake backend ───────────────────────────────────────────────────────────────────────
const backend = {
  verifiedCustomerId: null as string | null,
  orderSeenAtTurn: null as number | null,
  refunds: [] as { order_id: string; amount_usd: number }[],
  escalations: [] as string[],
};
let currentTurn = 0;

function runTool(name: string, input: Record<string, unknown>): { content: string; is_error?: boolean } {
  switch (name) {
    case "get_customer": {
      if (String(input.email).toLowerCase() !== "dana@example.com") return { content: "No customer with that email.", is_error: true };
      backend.verifiedCustomerId = "C-481";
      return { content: JSON.stringify({ customer_id: "C-481", name: "Dana Ruiz", verified: true }) };
    }
    case "lookup_order": {
      if (!backend.verifiedCustomerId || input.customer_id !== backend.verifiedCustomerId) {
        return { content: "customer_id is not a verified customer. Call get_customer first and use the customer_id it returns.", is_error: true };
      }
      if (input.order_id !== "A-2207") return { content: `No order ${String(input.order_id)} for this customer.`, is_error: true };
      backend.orderSeenAtTurn = currentTurn;
      return { content: JSON.stringify({ order_id: "A-2207", item: "E-reader", total_usd: 84.5, status: "delivered", refundable: true }) };
    }
    case "process_refund": {
      // Accepted only if the order was looked up in an EARLIER turn: no refunds on guessed amounts.
      if (backend.orderSeenAtTurn === null || backend.orderSeenAtTurn >= currentTurn) {
        return { content: "Look up the order with lookup_order first, then refund the total it returns.", is_error: true };
      }
      backend.refunds.push({ order_id: String(input.order_id), amount_usd: Number(input.amount_usd) });
      return { content: JSON.stringify({ refund_id: "R-9001", amount_usd: Number(input.amount_usd), status: "issued" }) };
    }
    case "escalate_to_human": {
      backend.escalations.push(String(input.reason));
      return { content: JSON.stringify({ ticket: "H-77", queue: "support-tier-2" }) };
    }
    default:
      return { content: `Unknown tool ${name}`, is_error: true };
  }
}

const tools: Anthropic.Tool[] = [
  {
    name: "get_customer",
    description: "Verify a customer's identity by email and return their customer_id. Always the first step: order and refund tools need the customer_id this returns.",
    input_schema: { type: "object", properties: { email: { type: "string" } }, required: ["email"] },
  },
  {
    name: "lookup_order",
    description: "Get one order (item, total_usd, status, refundable) for a verified customer. Needs the customer_id from get_customer and an order_id like A-1234.",
    input_schema: { type: "object", properties: { customer_id: { type: "string" }, order_id: { type: "string" } }, required: ["customer_id", "order_id"] },
  },
  {
    name: "process_refund",
    description: "Issue a refund for an order that lookup_order reported as refundable. amount_usd must be the order's total_usd.",
    input_schema: { type: "object", properties: { order_id: { type: "string" }, amount_usd: { type: "number" } }, required: ["order_id", "amount_usd"] },
  },
  {
    name: "escalate_to_human",
    description: "Hand the case to a human agent. Use when policy does not cover the request or you cannot make progress. Not for ordinary refunds of refundable orders.",
    input_schema: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] },
  },
];

const system =
  "You are a support agent for an electronics store. Resolve the request with the tools. " +
  "Before each tool call, tell the customer in one short sentence what you are about to check. " +
  "When the case is resolved, reply in at most two sentences.";

const messages: Anthropic.MessageParam[] = [
  { role: "user", content: "Hi, I'm dana@example.com. My order A-2207 arrived with a cracked screen. I'd like a refund, please." },
];

// What we record about every model response, so the stop rules can be compared afterwards.
interface Turn { n: number; stopReason: string | null; text: string; toolNames: string[]; refundsBeforeTools: number; refundsAfterTools: number }
const trace: Turn[] = [];

// ── The loop, as the guide keys it ────────────────────────────────────────────────────────────
for (currentTurn = 1; currentTurn <= SAFETY_CAP; currentTurn++) {
  const response = await client.messages.create({ model: MODEL, max_tokens: 2048, system, tools, messages });
  const calls = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ").trim();
  const turn: Turn = { n: currentTurn, stopReason: response.stop_reason, text, toolNames: calls.map((c) => c.name), refundsBeforeTools: backend.refunds.length, refundsAfterTools: backend.refunds.length };
  trace.push(turn);

  console.log(`turn ${currentTurn}: stop_reason=${response.stop_reason}`);
  if (text) console.log(`   text:  "${text.slice(0, 110)}${text.length > 110 ? "…" : ""}"`);
  for (const c of calls) console.log(`   tool:  ${c.name}(${JSON.stringify(c.input)})`);

  // 1) The assistant message goes into history, whole.
  messages.push({ role: "assistant", content: response.content });

  // 2) The stop signal is the structured field — not the text, not a counter.
  if (response.stop_reason === "end_turn") break; // the model has nothing more to do: present the answer
  if (response.stop_reason !== "tool_use") {
    console.log(`   (stopped on ${response.stop_reason}: neither of the two values this lab is about)`);
    break;
  }

  // 3) stop_reason === "tool_use": run the tools and append the results, so the next request
  //    lets the model reason about what it just learned.
  const results: Anthropic.ToolResultBlockParam[] = calls.map((c) => {
    const out = runTool(c.name, c.input as Record<string, unknown>);
    console.log(`   result: ${out.is_error ? "ERROR " : ""}${out.content.slice(0, 100)}`);
    return { type: "tool_result", tool_use_id: c.id, ...out };
  });
  turn.refundsAfterTools = backend.refunds.length;
  messages.push({ role: "user", content: results });
}

// ── The same trace, judged by each stop rule ──────────────────────────────────────────────────
const short = (s: string) => (s ? `"${s.slice(0, 60)}${s.length > 60 ? "…" : ""}"` : "(no text)");
const last = trace[trace.length - 1];

// A · the guide's rule: the turn whose stop_reason is "end_turn".
const a = trace.find((t) => t.stopReason === "end_turn");
// B · text as a completion indicator: stop at the first response that contains any text.
//     The loop returns that text and never runs the tools requested in the same response.
const b = trace.find((t) => t.text.length > 0);
// C · iteration cap as the primary stop: run NAIVE_CAP iterations, return whatever text is there.
const c = trace[Math.min(NAIVE_CAP, trace.length) - 1];
// D · natural-language signal: stop when the text "sounds finished".
const SOUNDS_DONE = /\b(refund(ed)?|processed|resolved|all set|done|complete[d]?)\b/i;
const d = trace.find((t) => SOUNDS_DONE.test(t.text));

console.log("\nSame trace, four stop rules");
console.log(`  A  stop_reason === "end_turn"        → ${a ? `stops at turn ${a.n} · refunds issued: ${a.refundsAfterTools} · returns ${short(a.text)}` : `never fired (last stop_reason: ${last.stopReason})`}`);
console.log(`  B  "the response has text"           → ${b ? `stops at turn ${b.n} (stop_reason was ${b.stopReason}) · refunds issued: ${b.refundsBeforeTools} · returns ${short(b.text)}` : "never fires: no response had text"}`);
console.log(`  C  iteration cap = ${NAIVE_CAP} (primary stop)  → stops at turn ${c.n} (stop_reason was ${c.stopReason}) · refunds issued: ${c.refundsAfterTools} · returns ${short(c.text)}`);
console.log(`  D  text matches /refund|done|…/      → ${d ? `stops at turn ${d.n} (stop_reason was ${d.stopReason}) · refunds issued: ${d.refundsBeforeTools} · returns ${short(d.text)}` : "never fires: the loop would run until something else stops it"}`);

console.log(`\nBackend at the end of the real loop (rule A): refunds ${JSON.stringify(backend.refunds)} · escalations ${backend.escalations.length}`);
console.log("Rules B and D depend on the words the model happened to choose. Rule C depends on a number you guessed.");
console.log("Only rule A reads the field the API sets for exactly this purpose.");
