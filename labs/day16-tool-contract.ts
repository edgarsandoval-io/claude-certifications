/**
 * Lab 16 · The tool description is the routing contract
 *
 * The SAME tool (get_order_status) is offered to Claude in two versions that differ ONLY in
 * their definition — name, handler, system prompt and customer messages are identical:
 *
 *   VAGUE    "Looks up an order."  — no parameter meaning, no format, no "ask when missing".
 *   PRECISE  what it returns, when to use it, what order_id is (and is NOT), the format with
 *            an example, what to do when the ID is missing, plus strict: true.
 *
 * Four customer messages go through both versions. We count how often the model calls the tool
 * with something that is NOT an order ID (a name, an email, bare digits) — a wasted round trip
 * that, in production, ends with "sorry, I can't find your order".
 *
 * The handler is shared and does two Domain-8 things on every call:
 *   1. Response shaping — the fake backend returns a bulky internal record; the handler sends
 *      back only the 4 fields the model needs (and none of the PII it doesn't).
 *   2. Actionable errors — a bad argument comes back as is_error: true with the expected format,
 *      so the model can recover instead of reporting failure.
 *
 * Run from the app, or: npx tsx labs/day16-tool-contract.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5"; // cheap tier; the lesson (fix the definition, not the model) holds at every tier
const MAX_CALLS_PER_CONVERSATION = 3; // a cap: never let a confused tool call loop forever

// A realistic product prompt: it pushes the model to act. Identical for both versions.
const SYSTEM = "You are the support assistant for Acme Shop. Be quick and helpful: use your tools whenever they can answer the customer.";

// ── Version 1: what Sample 3 in the exam guide calls the broken definition ──────────────────
const VAGUE: Anthropic.Tool = {
  name: "get_order_status",
  description: "Looks up an order.",
  input_schema: {
    type: "object",
    properties: { order_id: { type: "string" } },
    required: ["order_id"],
  },
};

// ── Version 2: the description + schema written as a contract ───────────────────────────────
const PRECISE: Anthropic.Tool = {
  name: "get_order_status",
  description:
    "Returns the current status, carrier and estimated delivery date of ONE order, given its order ID. " +
    "Use it whenever the customer asks where an order is, whether it shipped, or when it will arrive. " +
    "order_id is the identifier printed on the order confirmation email: 'ORD-' followed by 6 digits, e.g. ORD-482913. " +
    "It is never a customer name, email address or phone number. " +
    "If the customer gave only the 6 digits, add the 'ORD-' prefix. " +
    "If the customer has not given an order ID, do NOT call this tool and do not guess: ask them for the ID from their confirmation email.",
  // strict: true guarantees the input matches the schema (a string, present, no extra keys).
  // It does NOT guarantee the string means the right thing — "Maria Lopez" is a valid string.
  // The meaning lives in the description. That is the whole point of this lab.
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      order_id: {
        type: "string",
        description: "Order ID in the format ORD-###### (e.g. ORD-482913). Not a name or email.",
      },
    },
    required: ["order_id"],
    additionalProperties: false, // required by strict mode
  },
};

const CUSTOMER_MESSAGES = [
  "Hi! Where is order ORD-482913?", // control: both versions should get this right
  "Hi, this is Maria Lopez. Has my order shipped yet?", // a NAME, no ID
  "Can you check the order for maria.lopez@example.com? It's late.", // an EMAIL, no ID
  "My order number is 731150, when will it arrive?", // bare digits: format guidance matters
];

// ── The fake backend: returns what internal APIs really return — far more than the model needs ──
const BACKEND: Record<string, Record<string, unknown>> = {
  "ORD-482913": {
    order_id: "ORD-482913", status: "in_transit", carrier: "UPS", eta: "2026-12-04",
    customer: { name: "Maria Lopez", email: "maria.lopez@example.com", phone: "+1-555-0142", address: "12 Elm St, Springfield" },
    payment: { method: "visa", last4: "4242", fraud_score: 0.03, processor_ref: "ch_3Nq8xL2eZvKYlo2C" },
    warehouse: { site: "RNO-2", bin: "A-17-04", picker_id: "u_8812", packed_at: "2026-11-28T09:14:00Z" },
    internal_notes: "Customer called twice about delivery window. Do not offer discount codes.",
    line_items: [{ sku: "KB-101", qty: 1, unit_cost: 41.2 }, { sku: "MS-220", qty: 2, unit_cost: 9.8 }],
    audit: [{ at: "2026-11-27T18:02:00Z", by: "system", event: "created" }, { at: "2026-11-28T09:14:00Z", by: "u_8812", event: "packed" }],
  },
  "ORD-731150": {
    order_id: "ORD-731150", status: "delivered", carrier: "FedEx", eta: "2026-11-30",
    customer: { name: "Sam Okafor", email: "sam@example.com", phone: "+1-555-0199", address: "4 Oak Ave, Riverton" },
    payment: { method: "paypal", fraud_score: 0.01, processor_ref: "PAYID-M5XK" },
    warehouse: { site: "RNO-2", bin: "C-02-11", picker_id: "u_2290", packed_at: "2026-11-26T15:40:00Z" },
    internal_notes: "",
    line_items: [{ sku: "HD-900", qty: 1, unit_cost: 88.0 }],
    audit: [{ at: "2026-11-25T11:20:00Z", by: "system", event: "created" }],
  },
};

const ORDER_ID = /^ORD-\d{6}$/;

/** The tool handler. Same code for both versions: only the DEFINITION differs. */
function getOrderStatus(input: unknown): { content: string; is_error: boolean; note: string } {
  const orderId = String((input as { order_id?: unknown })?.order_id ?? "");

  // Error shaping: say what was wrong AND what a correct value looks like AND what to do next.
  if (!ORDER_ID.test(orderId)) {
    return {
      is_error: true,
      content: `"${orderId}" is not an order ID. Order IDs look like ORD-482913 ('ORD-' + 6 digits). Do not pass names or emails; ask the customer for the ID on their confirmation email.`,
      note: "✗ not an order ID → is_error with the expected format",
    };
  }
  const raw = BACKEND[orderId];
  if (!raw) {
    return {
      is_error: true,
      content: `No order ${orderId} exists. Ask the customer to double-check the 6 digits.`,
      note: "✗ well-formed but unknown → is_error",
    };
  }

  // Response shaping: 4 fields the model can act on. No PII, no payment data, no internal notes.
  const shaped = { order_id: raw.order_id, status: raw.status, carrier: raw.carrier, estimated_delivery: raw.eta };
  const rawChars = JSON.stringify(raw).length;
  const shapedJson = JSON.stringify(shaped);
  return { is_error: false, content: shapedJson, note: `✓ shaped result: raw ${rawChars} chars → ${shapedJson.length} chars sent` };
}

type Stats = { validCalls: number; wrongArgCalls: number; askedInstead: number; modelCalls: number; tokens: number };

async function runConversation(label: string, tool: Anthropic.Tool, text: string, stats: Stats) {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: text }];
  let firstTurn = true;

  for (let call = 1; call <= MAX_CALLS_PER_CONVERSATION; call++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 2048,
      output_config: { effort: "low" },
      system: SYSTEM,
      tools: [tool], // tool_choice defaults to auto: the model decides whether to call
      messages,
    });
    stats.modelCalls++;
    stats.tokens += response.usage.input_tokens + response.usage.output_tokens;
    messages.push({ role: "assistant", content: response.content });

    const uses = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (response.stop_reason !== "tool_use" || uses.length === 0) {
      if (firstTurn) stats.askedInstead++; // answered (usually: asked for the ID) without calling
      const reply = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
      console.log(`   💬 ${reply.replace(/\s+/g, " ").slice(0, 160)}`);
      return;
    }

    const results: Anthropic.ToolResultBlockParam[] = uses.map((u) => {
      const r = getOrderStatus(u.input);
      if (r.is_error && r.note.startsWith("✗ not an order ID")) stats.wrongArgCalls++;
      else stats.validCalls++;
      console.log(`   → tool_use ${JSON.stringify(u.input)}  ${r.note}`);
      return { type: "tool_result", tool_use_id: u.id, content: r.content, is_error: r.is_error };
    });
    messages.push({ role: "user", content: results }); // all results, one user message
    firstTurn = false;
  }
  console.log(`   ⚠ [${label}] hit the cap of ${MAX_CALLS_PER_CONVERSATION} model calls — reported as incomplete`);
}

const summary: Record<string, Stats> = {};
for (const [label, tool] of [["vague", VAGUE], ["precise", PRECISE]] as const) {
  const stats: Stats = { validCalls: 0, wrongArgCalls: 0, askedInstead: 0, modelCalls: 0, tokens: 0 };
  console.log(`\n══ ${label.toUpperCase()} definition: "${(tool.description ?? "").slice(0, 60)}${(tool.description ?? "").length > 60 ? "…" : ""}"`);
  for (const [i, text] of CUSTOMER_MESSAGES.entries()) {
    console.log(`\n#${i + 1} customer: ${text}`);
    await runConversation(label, tool, text, stats);
  }
  summary[label] = stats;
}

console.log("\n── Same tool, same handler, same messages — only the definition changed ──");
console.table(
  Object.fromEntries(
    Object.entries(summary).map(([k, s]) => [
      k,
      { "calls with a NON-ID arg": s.wrongArgCalls, "calls with a valid ID": s.validCalls, "asked first (no call)": s.askedInstead, "model calls": s.modelCalls, tokens: s.tokens },
    ]),
  ),
);
console.log("Wrong-argument calls are wasted round trips. The description prevents them; the is_error message recovers the ones that slip through.");
