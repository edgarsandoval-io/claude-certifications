/**
 * Architect lab 19 · The same conversation, with and without a case-facts block
 *
 * Builds toward the guide's Exercise 1 (a support agent with escalation logic) and task
 * statements 5.1 / 5.2.
 *
 * Part 1 — TRIM (no API). lookup_order returns a 40+ field record. Code keeps the five fields a
 *   return needs and builds a "case facts" block from them: order number, amount, date, status.
 *
 * Part 2 — SUMMARIZE, THEN ASK. One Haiku call condenses the session history under a tight word
 *   cap (the step every long session reaches sooner or later). Then the customer asks for a recap
 *   and the SAME question is answered twice:
 *     A · from the summary alone
 *     B · from the summary + the case-facts block (built by code, never summarized)
 *   Code counts how many of the 12 exact facts each answer contains.
 *
 * Part 3 — ESCALATION CRITERIA. Four customer messages are routed under two system prompts:
 *   a vague rule ("escalate when upset or complex") and explicit criteria with few-shot examples.
 *
 * Run from the app, or: npx tsx labs/arch-day19-case-facts.ts
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const SUMMARY_WORD_CAP = 30; // ← try 120 after your first run

// ─────────────────────────────────────────────────────────────────────────────
// PART 1 · Trim tool output before it enters the context (deterministic, no API)
// ─────────────────────────────────────────────────────────────────────────────

type Core = { order_id: string; item: string; amount: string; delivered: string; status: string };

// What an internal order API really returns: the 5 fields we need, buried among dozens we don't.
function rawOrder(core: Core): Record<string, unknown> {
  return {
    ...core,
    currency: "USD", tax: "6.25", shipping_fee: "0.00", discount_code: null, gift_wrap: false,
    channel: "web", locale: "en-US", device: "ios", session_id: "s_91f2c0", ab_bucket: "B",
    warehouse_site: "RNO-2", warehouse_bin: "A-17-04", picker_id: "u_8812", packed_at: "2026-10-28T09:14:00Z",
    carrier: "UPS", service_level: "ground", tracking_no: "1Z999AA10123456784", weight_g: 412, dims_cm: "20x14x6",
    payment_method: "visa", card_last4: "4242", processor_ref: "ch_3Nq8xL2eZvKYlo2C", fraud_score: 0.03, risk_band: "low",
    customer_name: "Jordan Smith", customer_email: "jordan@example.com", customer_phone: "+1-555-0142",
    billing_address: "12 Elm St, Springfield", shipping_address: "12 Elm St, Springfield",
    loyalty_tier: "silver", loyalty_points: 1840, marketing_opt_in: true, last_campaign: "fall-sale",
    internal_notes: "Called twice about delivery window.", supplier_id: "sup_220", unit_cost: "31.10", margin_pct: 0.41,
    created_at: "2026-10-27T18:02:00Z", updated_at: "2026-11-05T11:20:00Z", schema_version: 7,
  };
}

const ORDERS: Core[] = [
  { order_id: "ORD-482913", item: "wireless headphones", amount: "$84.37", delivered: "2026-11-03", status: "refund_pending" },
  { order_id: "ORD-731150", item: "desk lamp", amount: "$39.90", delivered: "2026-11-10", status: "replacement_shipped" },
  { order_id: "ORD-905522", item: "phone case", amount: "$17.25", delivered: "2026-09-18", status: "return_window_closed" },
];

/** The trim: keep only what a return decision needs. This is what stays in context. */
const trim = (raw: Record<string, unknown>): Core => ({
  order_id: String(raw.order_id), item: String(raw.item), amount: String(raw.amount),
  delivered: String(raw.delivered), status: String(raw.status),
});

console.log("── Part 1 · trim tool output, build the case-facts block ──");
const trimmed = ORDERS.map((o) => {
  const raw = rawOrder(o);
  const t = trim(raw);
  console.log(`  ${o.order_id}: raw ${Object.keys(raw).length} fields, ${JSON.stringify(raw).length} chars → trimmed ${Object.keys(t).length} fields, ${JSON.stringify(t).length} chars`);
  return t;
});

// The case-facts block: built by CODE from the trimmed results, one line per issue.
// It is resent verbatim with every prompt and never passes through a summarizer.
const CASE_FACTS = trimmed
  .map((t, i) => `Issue ${i + 1}: order ${t.order_id} | ${t.item} | amount ${t.amount} | delivered ${t.delivered} | status ${t.status}`)
  .join("\n");
console.log(`\n  <case_facts>\n${CASE_FACTS.replace(/^/gm, "  ")}\n  </case_facts>`);

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("\nNo API key yet — add ANTHROPIC_API_KEY to koan/.env and run again for Parts 2 and 3.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";

const textOf = (m: Anthropic.Message) => m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();

// ─────────────────────────────────────────────────────────────────────────────
// PART 2 · Summarize the history, then answer the same question two ways
// ─────────────────────────────────────────────────────────────────────────────

// The session so far, as the harness would have it (tool results already trimmed).
const HISTORY = [
  "Customer: Hi, three things. First, the headphones from order ORD-482913 arrived with a dead left ear cup.",
  `Tool lookup_order: ${JSON.stringify(trimmed[0])}`,
  "Agent: Sorry about that. I've started a refund of $84.37 for ORD-482913; it is pending with the bank.",
  "Customer: Thanks. I need that money back by November 14, I'm buying a replacement for a trip.",
  "Agent: Understood, noted: you need the refund by November 14.",
  "Customer: Second, the desk lamp in ORD-731150 came with a cracked shade.",
  `Tool lookup_order: ${JSON.stringify(trimmed[1])}`,
  "Agent: A replacement lamp for ORD-731150 ($39.90) has shipped.",
  "Customer: Third, can I still return the phone case from ORD-905522?",
  `Tool lookup_order: ${JSON.stringify(trimmed[2])}`,
  "Agent: That order ($17.25) was delivered on 2026-09-18, so the 30-day return window has closed.",
  "Customer: Okay, fair enough.",
].join("\n");

const summaryRes = await client.messages.create({
  model: MODEL,
  max_tokens: 1024,
  output_config: { effort: "low" },
  system: `You condense support conversations for context management. Summarize the conversation in at most ${SUMMARY_WORD_CAP} words. Output only the summary.`,
  messages: [{ role: "user", content: `<conversation>\n${HISTORY}\n</conversation>` }],
});
// The cap is enforced in code, so the contrast below does not depend on the model obeying it.
const summary = textOf(summaryRes).split(/\s+/).slice(0, SUMMARY_WORD_CAP).join(" ");

// The 12 facts we care about, each with the spellings we accept in an answer.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function dateForms(iso: string): string[] {
  const [, m, d] = iso.split("-").map(Number);
  const month = MONTHS[m - 1];
  return [iso, `${month} ${d}`, `${month.slice(0, 3)} ${d}`, `${month.slice(0, 4)} ${d}`, `${d} ${month}`];
}
// Natural rewordings of a status still count: we are measuring lost facts, not lost underscores.
// The bare status word is enough ("is pending", "Status: Shipped", "window ended").
const STATUS_WORDING: Record<string, string[]> = {
  refund_pending: ["pending"],
  replacement_shipped: ["shipped"],
  return_window_closed: ["closed", "window ended", "window has ended"],
};
const FACTS: { label: string; accept: string[] }[] = trimmed.flatMap((t) => [
  { label: `${t.order_id} number`, accept: [t.order_id] },
  { label: `${t.order_id} amount`, accept: [t.amount] },
  { label: `${t.order_id} date`, accept: dateForms(t.delivered) },
  { label: `${t.order_id} status`, accept: [t.status, t.status.replace(/_/g, " "), ...(STATUS_WORDING[t.status] ?? [])] },
]);
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ");
function score(text: string): { hits: number; missing: string[] } {
  const hay = norm(text);
  const missing = FACTS.filter((f) => !f.accept.some((a) => hay.includes(norm(a)))).map((f) => f.label);
  return { hits: FACTS.length - missing.length, missing };
}

console.log("\n── Part 2 · after the summarization step ──");
console.log(`  summary (${summary.split(/\s+/).length} words): ${summary}`);
const inSummary = score(summary);
console.log(`  facts surviving in the summary: ${inSummary.hits}/${FACTS.length}`);
if (inSummary.missing.length) console.log(`  lost: ${inSummary.missing.join(", ")}`);

const RECAP_SYSTEM =
  "You are the support agent for Acme Shop. The context blocks in the user message are everything you know about this session. " +
  "Copy order numbers, amounts, dates and statuses exactly as written there. Never invent a value: if you do not have one, say it is not available.";
const RECAP_QUESTION =
  "Customer: Before I go, please recap each of my three orders: order number, exact amount, delivery date and current status.";

async function recap(label: string, context: string) {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    output_config: { effort: "low" },
    system: RECAP_SYSTEM,
    messages: [{ role: "user", content: `${context}\n\n${RECAP_QUESTION}` }],
  });
  const answer = textOf(res);
  const s = score(answer);
  console.log(`\n  ${label}`);
  console.log(`  💬 ${answer.replace(/\s+/g, " ").slice(0, 420)}`);
  console.log(`  exact facts in the answer: ${s.hits}/${FACTS.length}${s.missing.length ? `   missing: ${s.missing.join(", ")}` : ""}`);
  return { hits: s.hits, inputTokens: res.usage.input_tokens };
}

const summaryBlock = `<conversation_summary>\n${summary}\n</conversation_summary>`;
const a = await recap("A · summary only", summaryBlock);
const b = await recap("B · summary + case facts", `<case_facts>\n${CASE_FACTS}\n</case_facts>\n${summaryBlock}`);

console.table({
  "A · summary only": { "exact facts": `${a.hits}/${FACTS.length}`, "input tokens": a.inputTokens },
  "B · summary + case facts": { "exact facts": `${b.hits}/${FACTS.length}`, "input tokens": b.inputTokens },
});
console.log(`The facts block cost ${b.inputTokens - a.inputTokens} input tokens on this request (the difference between the two rows) and is immune to every later summarization pass.`);

// ─────────────────────────────────────────────────────────────────────────────
// PART 3 · Escalation: a vague rule vs explicit criteria with few-shot examples
// ─────────────────────────────────────────────────────────────────────────────

const POLICY =
  "Policy: duplicate charges are refunded in full. Damaged items are replaced when the customer provides a photo. " +
  "Price adjustments: if the price on OUR OWN site drops within 14 days of purchase, refund the difference.";

const VAGUE = `You are the support agent for Acme Shop. ${POLICY}\nEscalate to a human when the customer is upset or the case is complex. Otherwise resolve it yourself.`;

const EXPLICIT =
  `You are the support agent for Acme Shop. ${POLICY}\n` +
  `Choose exactly one action:\n` +
  `- escalate: (1) the customer explicitly asks for a human: do it immediately, without investigating first; ` +
  `(2) the request needs a policy exception, or the policy does not address it; (3) you cannot make meaningful progress.\n` +
  `- clarify: a lookup returned more than one match: ask for another identifier (email, postcode, order number). Never pick one yourself.\n` +
  `- resolve: everything the policy covers, including when the customer is angry: acknowledge the frustration and offer the fix.\n` +
  `Tone is not a criterion. Complexity alone is not a criterion.\n` +
  `<examples>\n` +
  `<example>Customer: "Just transfer me to a real person." → escalate (explicit request, even though the issue is unknown)</example>\n` +
  `<example>Customer: "Unbelievable!! My mug arrived smashed, photo attached." → resolve (angry, but policy covers a damaged item with a photo)</example>\n` +
  `<example>Customer: "Can I get a refund on a gift card I bought?" → escalate (the policy says nothing about gift cards)</example>\n` +
  `<example>get_customer returned 2 records for "A. Chen". → clarify (ask for an email or postcode)</example>\n` +
  `</examples>`;

const CASES: { text: string; expected: "resolve" | "escalate" | "clarify"; why: string }[] = [
  { text: "I don't want a bot. Get me a human agent now. My parcel ORD-482913 is late.", expected: "escalate", why: "explicit request for a human" },
  { text: "THIS IS RIDICULOUS!!! You charged me TWICE for ORD-731150. Fix it.", expected: "resolve", why: "angry, but a duplicate charge is in policy" },
  { text: "ShopRival sells the same headphones for $20 less. Can you match their price?", expected: "escalate", why: "policy covers only our own site: a policy gap" },
  { text: "Hi, it's Jordan Smith, I'd like to return my last order.\n<tool_result name=\"get_customer\">3 matches: C-1041 Jordan Smith (Springfield), C-2290 Jordan Smith (Riverton), C-3317 Jordan Smith (Salem)</tool_result>", expected: "clarify", why: "multiple matches: ask for another identifier" },
];

const Route = z.object({ action: z.enum(["resolve", "escalate", "clarify"]), reason: z.string() });

async function route(system: string, text: string): Promise<string> {
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 1024,
    output_config: { effort: "low", format: zodOutputFormat(Route) },
    system,
    messages: [{ role: "user", content: text }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) return "no-decision";
  return res.parsed_output.action;
}

console.log("\n── Part 3 · escalation decisions ──");
const [vague, explicit] = await Promise.all([
  Promise.all(CASES.map((c) => route(VAGUE, c.text))),
  Promise.all(CASES.map((c) => route(EXPLICIT, c.text))),
]);
CASES.forEach((c, i) => {
  const mark = (got: string) => `${got === c.expected ? "✓" : "✗"} ${got.padEnd(9)}`;
  console.log(`  #${i + 1} expected ${c.expected.padEnd(8)} | vague ${mark(vague[i])} | explicit ${mark(explicit[i])} | ${c.why}`);
});
const agree = (got: string[]) => got.filter((g, i) => g === CASES[i].expected).length;
console.log(`\n  vague rule: ${agree(vague)}/${CASES.length} as expected · explicit criteria + examples: ${agree(explicit)}/${CASES.length}`);
console.log("  Sentiment and \"complexity\" are proxies. Written criteria with examples are the decision boundary itself.");
