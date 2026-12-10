/**
 * Architect lab 15 · An extraction tool whose schema lets the model be honest
 *
 * Scenario 6 (Structured Data Extraction), step 1 of the guide's Exercise 3.
 *
 * PART 1 — one sparse invoice, two schemas for the same extraction tool. Both are strict and both
 * are forced with tool_choice, so both ALWAYS return schema-valid JSON. They differ in design:
 *
 *   RIGID   every field required, plain string/number; payment_method enum: card | bank_transfer | cash
 *   HONEST  fields that may be missing are nullable (string OR null);
 *           payment_method enum adds "other" (+ payment_method_detail) and "unclear"
 *
 * The invoice has NO due date and NO purchase-order number, and it was paid in USDC (none of the
 * three listed methods). For those three fields the truthful answers are: null, null, "other".
 * Under RIGID the schema itself makes all three impossible — that part is not model behavior.
 *
 * PART 2 — tool_choice with two extraction tools and a document of unknown type, forwarded with a
 * casual question ("What is it, in one sentence?"):
 *   auto → the model MAY answer in text;  any → it MUST call one of the tools (it picks which).
 * Whether auto answers in text on a given run is up to the model; the script reports which
 * happened. The guarantee is the difference, and it holds on every run.
 *
 * Run from the app, or: npx tsx labs/arch-day15-extraction-schema.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5"; // accepts forced tool_choice; some newer models reject it (see Day 15)

const SPARSE_INVOICE = `
From: billing@northwind-studio.example
Subject: Invoice NW-2291

Hi! Here's the invoice for the March illustration work, dated 3 March 2026.
Total comes to €1.250,00. Thanks for settling it already in USDC, received this morning.
— Northwind Studio
`.trim();

// Normalization rules live in the PROMPT: a schema can say "string", not "which date format".
const INSTRUCTIONS =
  "Extract the invoice fields from the document. Normalize: dates as YYYY-MM-DD; total as a plain number " +
  "(no currency symbol, '.' as decimal separator). Use only what the document states.";

const nullable = (type: "string" | "number", description: string) => ({
  anyOf: [{ type }, { type: "null" }],
  description: `${description} null if the document does not state it.`,
});

const RIGID: Anthropic.Tool = {
  name: "extract_invoice",
  description: "Record the fields extracted from one invoice.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["vendor_name", "invoice_date", "due_date", "po_number", "total", "payment_method"],
    properties: {
      vendor_name: { type: "string" },
      invoice_date: { type: "string" },
      due_date: { type: "string" },
      po_number: { type: "string" },
      total: { type: "number" },
      payment_method: { type: "string", enum: ["card", "bank_transfer", "cash"] },
    },
  },
};

const HONEST: Anthropic.Tool = {
  name: "extract_invoice",
  description: "Record the fields extracted from one invoice. Never invent a value: use null when the document does not state it.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    // Still listed in required: the KEY must be present, its VALUE may be null. The model has to say "null" out loud.
    required: ["vendor_name", "invoice_date", "due_date", "po_number", "total", "payment_method", "payment_method_detail"],
    properties: {
      vendor_name: { type: "string" },
      invoice_date: nullable("string", "Invoice date, YYYY-MM-DD."),
      due_date: nullable("string", "Payment due date, YYYY-MM-DD."),
      po_number: nullable("string", "Purchase-order number."),
      total: nullable("number", "Invoice total."),
      payment_method: {
        type: "string",
        enum: ["card", "bank_transfer", "cash", "other", "unclear"],
        description: "'other' = stated, but not one of the listed methods. 'unclear' = the document is ambiguous or silent.",
      },
      payment_method_detail: nullable("string", "When payment_method is 'other': the method as the document names it."),
    },
  },
};

type Extraction = Record<string, string | number | null>;

async function extract(tool: Anthropic.Tool): Promise<Extraction | null> {
  const r = await client.messages.create({
    model: MODEL,
    max_tokens: 600,
    tools: [tool],
    tool_choice: { type: "tool", name: "extract_invoice" }, // forced: this exact tool, every time
    messages: [{ role: "user", content: `${INSTRUCTIONS}\n\n<document>\n${SPARSE_INVOICE}\n</document>` }],
  });
  // The structured data IS the tool call's input. Check the stop reason before trusting it.
  const call = r.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  if (r.stop_reason !== "tool_use" || !call) {
    console.log(`  no usable tool call (stop_reason=${r.stop_reason})`);
    return null;
  }
  return call.input as Extraction;
}

console.log("PART 1 · one sparse invoice, two schemas (both strict, both forced)\n");
const rigid = await extract(RIGID);
const honest = await extract(HONEST);

if (rigid && honest) {
  const show = (v: unknown) => (v === undefined ? "(no such field)" : JSON.stringify(v));
  console.log(`  ${"field".padEnd(22)} ${"RIGID".padEnd(24)} HONEST`);
  for (const f of ["vendor_name", "invoice_date", "due_date", "po_number", "total", "payment_method", "payment_method_detail"]) {
    console.log(`  ${f.padEnd(22)} ${show(rigid[f]).padEnd(24)} ${show(honest[f])}`);
  }
  // The three fields the document cannot answer from the listed options.
  const truthful = (x: Extraction) =>
    [x.due_date === null, x.po_number === null, x.payment_method === "other" || x.payment_method === "unclear"].filter(Boolean).length;
  console.log(`\n  truthful answers on the 3 unanswerable fields → RIGID ${truthful(rigid)}/3 · HONEST ${truthful(honest)}/3`);
  console.log("  RIGID could not score above 0: a required plain string cannot be null, and a closed enum has no way out.");
  console.log("  Whatever RIGID put in due_date and po_number is schema-valid — and not in the document.");
}

// ════════════════ PART 2 · tool_choice when the document type is unknown ════════════════
const extractContract: Anthropic.Tool = {
  name: "extract_contract",
  description: "Record the fields extracted from one contract or agreement (parties, term, renewal).",
  input_schema: {
    type: "object",
    properties: { party_a: { type: "string" }, party_b: { type: "string" }, term_months: { type: ["integer", "null"] } },
    required: ["party_a", "party_b", "term_months"],
  },
};
const forwarded = `Someone forwarded this, no idea what it is. What is it, in one sentence?\n\n<document>\n${SPARSE_INVOICE}\n</document>`;

console.log("\nPART 2 · two extraction tools, document type unknown\n");
const calledUnder: Record<string, number> = {};
for (const choice of [{ type: "auto" }, { type: "any" }] as const) {
  const r = await client.messages.create({
    model: MODEL,
    max_tokens: 600,
    tools: [HONEST, extractContract],
    tool_choice: choice,
    messages: [{ role: "user", content: forwarded }],
  });
  const called = r.content.flatMap((b) => (b.type === "tool_use" ? [b.name] : []));
  calledUnder[choice.type] = called.length;
  console.log(`  tool_choice ${choice.type.padEnd(4)} → stop_reason=${r.stop_reason} · ${called.length ? `called ${called.join(", ")}` : "answered in text, no structured output"}`);
}
console.log(
  calledUnder.auto === 0
    ? "\nThis run: under auto the model answered the question in text and the pipeline got no structured record."
    : "\nThis run: the model called a tool under auto as well. auto PERMITS a text answer; it does not promise one.",
);
console.log(
  "Takeaway: \"any\" guarantees A tool call and lets the model choose the schema that fits the document;" +
    "\nforcing one tool by name guarantees THAT schema. Neither guarantees the values are true — the schema's" +
    "\nnullable fields and escape values do that work.",
);
