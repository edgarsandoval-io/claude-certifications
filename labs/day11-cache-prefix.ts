/**
 * Lab 11 · Watch the cache: write, read, invalidate
 *
 * Prompt caching is an EXACT PREFIX MATCH. The API renders tools → system → messages and
 * caches the bytes up to each `cache_control` breakpoint. A later request reads the entry
 * only if every byte up to that breakpoint is identical.
 *
 * Four calls, one breakpoint at the end of a ~5,000-token handbook (the system prompt):
 *   1 · cold                         → predict: write ≈ handbook, read 0
 *   2 · same prefix, new question    → predict: read ≈ handbook (the question is AFTER the breakpoint)
 *   3 · ONE character changed, line 1 → predict: ?
 *   4 · back to the original prefix  → predict: ?
 *
 * Commit to your predictions for calls 3 and 4 before running.
 *
 * Run from the app, or: npx tsx labs/day11-cache-prefix.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";

// Flip to true for the "layered" variant: two system blocks, one breakpoint each, with the
// version line moved to the start of the SECOND block. Then a version change only
// invalidates the second layer — the first still reads.
const LAYERED = false;

// Prices as multiples of the base input rate. Ratios are stable; dollar prices are not.
// Cache read is 0.1× on Haiku 5.5 (some newer models are lower). Output is 5× input on Haiku 5.5.
const RATE = { input: 1, cacheWrite5m: 1.25, cacheRead: 0.1, output: 5 };
// List price at time of writing for prompts ≤ 100K tokens — verify on the pricing page.
const USD_PER_MTOK_INPUT = 0.1;

// ── A deterministic prefix ─────────────────────────────────────────────────────────────
// Built from fixed arrays: same input → same bytes, every run. (Anything random or
// time-based in here would be a silent invalidator.)
const CITIES = ["Lisbon", "Osaka", "Denver", "Nairobi", "Oslo", "Lima", "Hanoi", "Perth", "Quebec", "Tallinn"];
const TOPICS = ["hotel nightly cap", "meal per-diem", "rail travel", "taxi reimbursement", "conference fees", "visa costs", "baggage fees", "lounge access", "travel insurance", "client entertainment"];
const RULES = 100; // ~50 tokens each

const rules = Array.from({ length: RULES }, (_, i) => {
  const city = CITIES[i % CITIES.length];
  const topic = TOPICS[Math.floor(i / CITIES.length) % TOPICS.length];
  const amount = 40 + ((i * 37) % 260);
  return `Rule ${i + 1} (${topic}, ${city}): employees travelling to ${city} may claim ${topic} up to ${amount} EUR per trip day; anything above that needs written approval from a cost-center manager before booking, and receipts must be uploaded within 14 days of return.`;
});

const INSTRUCTIONS = "You answer employee questions using only the travel policy rules below. Reply in one sentence.";

function systemBlocks(version: string): Anthropic.TextBlockParam[] {
  if (!LAYERED) {
    // Single breakpoint. The version sits in LINE 1 — the earliest possible byte to change.
    return [{
      type: "text",
      text: [`Northwind Travel Policy Handbook ${version}.`, INSTRUCTIONS, "", ...rules].join("\n"),
      cache_control: { type: "ephemeral" }, // default TTL: 5 minutes
    }];
  }
  // Layered by change cadence: the part that never changes first, the versioned part second.
  const half = Math.ceil(rules.length / 2);
  return [
    { type: "text", text: ["Northwind Travel Policy Handbook.", INSTRUCTIONS, "", ...rules.slice(0, half)].join("\n"), cache_control: { type: "ephemeral" } },
    { type: "text", text: [`Edition ${version}.`, ...rules.slice(half)].join("\n"), cache_control: { type: "ephemeral" } },
  ];
}

// How big is the prefix? Below the model's minimum cacheable length a breakpoint is
// silently ignored (cache_creation_input_tokens: 0). Count it — don't guess.
const prefixTokens = (
  await client.messages.countTokens({ model: MODEL, system: systemBlocks("v1"), messages: [{ role: "user", content: "x" }] })
).input_tokens;
console.log(`\nPrefix ≈ ${prefixTokens} tokens (countTokens, incl. a 1-token placeholder question). Layered: ${LAYERED}\n`);

// ── The four calls ─────────────────────────────────────────────────────────────────────
// Sequential on purpose: an entry becomes readable only once the first response starts
// streaming, so parallel calls over a cold prefix would all write and none would read.
const CALLS = [
  { label: "1 · cold", version: "v1", question: "What is the hotel nightly cap in Osaka?" },
  { label: "2 · same prefix, new question", version: "v1", question: "What is the meal per-diem in Lima?" },
  { label: "3 · one char changed (v1→v2)", version: "v2", question: "What is the hotel nightly cap in Osaka?" },
  { label: "4 · back to v1", version: "v1", question: "How much taxi reimbursement can I claim in Oslo?" },
];

type Row = { call: string; input: number; cache_write: number; cache_read: number; output: number; cost_eq: number; uncached_eq: number };
const rows: Row[] = [];

for (const c of CALLS) {
  const r = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    // Keep thinking/effort settings identical on every call: changing them can invalidate the cache.
    output_config: { effort: "low" },
    system: systemBlocks(c.version),
    messages: [{ role: "user", content: c.question }], // after the breakpoint: free to vary
  });
  const u = r.usage;
  const input = u.input_tokens;
  const write = u.cache_creation_input_tokens ?? 0;
  const read = u.cache_read_input_tokens ?? 0;
  const output = u.output_tokens;
  rows.push({
    call: c.label,
    input,
    cache_write: write,
    cache_read: read,
    output,
    // What you actually paid, in base-input-token equivalents:
    cost_eq: Math.round(input * RATE.input + write * RATE.cacheWrite5m + read * RATE.cacheRead + output * RATE.output),
    // What the same call would cost with no caching at all (every prompt token at 1×):
    uncached_eq: Math.round((input + write + read) * RATE.input + output * RATE.output),
  });
  const answer = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
  console.log(`${c.label}: ${answer}`);
}

console.log("\n── Usage meters per call (total prompt = input + cache_write + cache_read) ──");
console.table(rows);

const paid = rows.reduce((s, r) => s + r.cost_eq, 0);
const baseline = rows.reduce((s, r) => s + r.uncached_eq, 0);
const usd = (eq: number) => `$${((eq / 1_000_000) * USD_PER_MTOK_INPUT).toFixed(5)}`;
console.log(`With caching: ${paid} input-token equivalents (${usd(paid)}) · without: ${baseline} (${usd(baseline)})`);
console.log(`Saved ${Math.round((1 - paid / baseline) * 100)}% over 4 calls — the cold writes cost MORE than uncached; every hit costs a tenth.`);
console.log("Rule of thumb: with a 5-minute TTL, caching pays from the 2nd request (1.25 + 0.1 < 2).");
