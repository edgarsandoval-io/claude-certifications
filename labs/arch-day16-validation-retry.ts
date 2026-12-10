/**
 * Architect lab 16 · A validation-retry loop, and the error it can never fix
 *
 * Scenario 6 (Structured Data Extraction), step 2 of the guide's Exercise 3.
 *
 * The extraction tool is strict and forced, so every response is schema-valid JSON. The schema
 * cannot check MEANING, so code validates after every extraction and sorts each failure into a class:
 *
 *   format    invoice_date is not YYYY-MM-DD                         → retry can fix it
 *   semantic  line items don't add up to the stated total            → retry can fix it (re-read)
 *   absent    po_number is missing, or is not in the document        → retry can NOT fix it
 *
 * On a failure, the follow-up request carries three things: the original document, the failed
 * extraction, and the specific validation errors.
 *
 *   Doc 1  starts from a RECORDED failed extraction (date as 03/04/2026, one amount misread),
 *          so the lab always begins from the same two errors.
 *   Doc 2  says "PO: see master purchase agreement" — the number exists only in a document we
 *          were not given. The validator needs PO-12345 format AND the value present in the source,
 *          so nothing the model answers can pass. That is enforced by code, not by luck.
 *   Doc 3  contradicts itself: the lines add up to 1,180.00, the stated total is 1,210.00.
 *          The schema has stated_total, calculated_total and conflict_detected for exactly this.
 *
 * Run from the app, or: npx tsx labs/arch-day16-validation-retry.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";
const MAX_RETRIES = 2;
const CLASSIFY_BEFORE_RETRY = false; // ← after your first run set to true: "absent" errors skip the retries

interface Extraction {
  vendor_name: string;
  invoice_date: string | null;
  po_number: string | null;
  line_items: { description: string; amount: number }[];
  stated_total: number | null;
  calculated_total: number | null;
  conflict_detected: boolean;
}
type ErrorClass = "format" | "semantic" | "absent";
interface ValidationError { cls: ErrorClass; message: string }

const orNull = (type: "string" | "number", description: string) => ({ anyOf: [{ type }, { type: "null" }], description });
const extractTool: Anthropic.Tool = {
  name: "extract_invoice",
  description: "Record the fields extracted from one invoice. Use null for anything the document does not state; never invent a value.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["vendor_name", "invoice_date", "po_number", "line_items", "stated_total", "calculated_total", "conflict_detected"],
    properties: {
      vendor_name: { type: "string" },
      invoice_date: orNull("string", "YYYY-MM-DD."),
      po_number: orNull("string", "Purchase-order number exactly as printed, e.g. PO-12345. null if not printed in this document."),
      line_items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["description", "amount"],
          properties: { description: { type: "string" }, amount: { type: "number" } },
        },
      },
      // Self-correction fields: two numbers that SHOULD agree, extracted separately, plus a flag.
      stated_total: orNull("number", "The total exactly as the document states it."),
      calculated_total: orNull("number", "Your own sum of the line item amounts."),
      conflict_detected: { type: "boolean", description: "true when the document's own numbers disagree with each other." },
    },
  },
};

const DOC1 = `INVOICE — Brightleaf Design
Date: 4 March 2026        PO-88417
Brand workshop ............ 600.00
Illustration set .......... 405.00
Licensing ................. 245.00
TOTAL ................... 1,250.00`;

const DOC2 = `Invoice from Calder Freight
Issued 2026-03-09. PO: see master purchase agreement.
Pallet transport ......... 320.00
Customs handling .......... 80.00
Total due: 400.00`;

const DOC3 = `Harrow & Pike — statement of charges, 2026-03-12, PO-55102
Site survey ............... 700.00
Report .................... 480.00
Amount payable: 1,210.00`;

// Doc 1's first attempt, recorded: US-style date, and 405.00 misread as 450.00.
const DOC1_RECORDED: Extraction = {
  vendor_name: "Brightleaf Design",
  invoice_date: "03/04/2026",
  po_number: "PO-88417",
  line_items: [
    { description: "Brand workshop", amount: 600 },
    { description: "Illustration set", amount: 450 },
    { description: "Licensing", amount: 245 },
  ],
  stated_total: 1250,
  calculated_total: 1250,
  conflict_detected: false,
};

/** Business rules a JSON schema cannot express. Each error says exactly what is wrong. */
function validate(doc: string, x: Extraction): ValidationError[] {
  const errors: ValidationError[] = [];
  if (x.invoice_date === null || !/^\d{4}-\d{2}-\d{2}$/.test(x.invoice_date)) {
    errors.push({ cls: "format", message: `invoice_date: expected YYYY-MM-DD, got ${JSON.stringify(x.invoice_date)}.` });
  }
  const sum = Math.round(x.line_items.reduce((s, li) => s + li.amount, 0) * 100) / 100; // code does the arithmetic
  if (x.stated_total !== null && Math.abs(sum - x.stated_total) > 0.005 && !x.conflict_detected) {
    errors.push({
      cls: "semantic",
      message: `line_items sum to ${sum.toFixed(2)} but stated_total is ${x.stated_total.toFixed(2)}. Re-read each amount in the document. If the document itself disagrees, keep both numbers and set conflict_detected to true.`,
    });
  }
  if (x.po_number === null) {
    errors.push({ cls: "absent", message: "po_number is null, but accounts payable requires one." });
  } else if (!/^PO-\d{5}$/.test(x.po_number) || !doc.includes(x.po_number)) {
    errors.push({ cls: "absent", message: `po_number ${JSON.stringify(x.po_number)} is not a PO-12345 number printed in this document.` });
  }
  return errors;
}

const INSTRUCTIONS = "Extract the invoice fields. Dates as YYYY-MM-DD, amounts as plain numbers. Use only what this document states.";
let apiCalls = 0;

async function callModel(content: string): Promise<Extraction | null> {
  apiCalls++;
  const r = await client.messages.create({
    model: MODEL,
    max_tokens: 700,
    tools: [extractTool],
    tool_choice: { type: "tool", name: "extract_invoice" },
    messages: [{ role: "user", content }],
  });
  const call = r.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  return r.stop_reason === "tool_use" && call ? (call.input as Extraction) : null;
}

const firstAttempt = (doc: string) => callModel(`${INSTRUCTIONS}\n\n<document>\n${doc}\n</document>`);

/** The follow-up request: document + failed extraction + the specific errors. */
const retry = (doc: string, failed: Extraction, errors: ValidationError[]) =>
  callModel(
    `${INSTRUCTIONS}\n\n<document>\n${doc}\n</document>\n\n` +
      `<previous_extraction>\n${JSON.stringify(failed)}\n</previous_extraction>\n\n` +
      `<validation_errors>\n${errors.map((e) => `- ${e.message}`).join("\n")}\n</validation_errors>\n\n` +
      "The previous extraction failed validation. Correct exactly these errors from the document. " +
      "If the document does not contain what an error asks for, keep null.",
  );

interface Outcome { name: string; retries: number; status: string }
const outcomes: Outcome[] = [];

async function run(name: string, doc: string, recorded?: Extraction) {
  console.log(`\n${name}`);
  let current = recorded ?? (await firstAttempt(doc));
  if (recorded) console.log("  attempt 0 (recorded, no API call)");
  let retries = 0;
  for (;;) {
    if (!current) { outcomes.push({ name, retries, status: "no tool call → error queue" }); return; }
    const errors = validate(doc, current);
    for (const e of errors) console.log(`  ✗ [${e.cls}] ${e.message.slice(0, 110)}`);
    if (errors.length === 0) {
      const flag = current.conflict_detected ? ` · conflict_detected: stated ${current.stated_total} vs calculated ${current.calculated_total} → human review` : "";
      console.log(`  ✓ valid${flag}`);
      outcomes.push({ name, retries, status: current.conflict_detected ? "valid, source conflict flagged" : "valid" });
      return;
    }
    const onlyAbsent = errors.every((e) => e.cls === "absent");
    if (CLASSIFY_BEFORE_RETRY && onlyAbsent) {
      console.log("  → not retried: the information is not in the source. Routed to a human.");
      outcomes.push({ name, retries, status: "absent from source → human (no retry spent)" });
      return;
    }
    if (retries === MAX_RETRIES) {
      console.log(`  → still failing after ${MAX_RETRIES} retries. Routed to a human.`);
      outcomes.push({ name, retries, status: onlyAbsent ? "absent from source → human" : "unresolved → human" });
      return;
    }
    retries++;
    console.log(`  retry ${retries}: document + failed extraction + ${errors.length} specific error(s)`);
    current = await retry(doc, current, errors);
  }
}

console.log(`Validation-retry loop · up to ${MAX_RETRIES} retries · classify before retry: ${CLASSIFY_BEFORE_RETRY}`);
await run("Doc 1 · format + misread amount (recorded first attempt)", DOC1, DOC1_RECORDED);
await run("Doc 2 · PO number exists only in another document", DOC2);
await run("Doc 3 · the document contradicts itself", DOC3);

console.log("\nSUMMARY");
for (const o of outcomes) console.log(`  ${o.name.slice(0, 5)} · retries ${o.retries} · ${o.status}`);
console.log(`  API calls: ${apiCalls}`);
console.log(
  "\nTakeaway: a retry with the specific error fixes what the model got wrong about a document it HAS." +
    "\nIt cannot produce what the document does not contain — classify the error first, then decide.",
);
