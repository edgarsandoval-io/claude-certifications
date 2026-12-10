/**
 * Architect lab 17 · Handling a batch: join by custom_id, resubmit only what failed, check the SLA
 *
 * Scenario 6 (Structured Data Extraction), step 4 of the guide's Exercise 3.
 *
 * A real batch can take up to 24 hours, so this lab SIMULATES the Message Batches API locally and
 * deterministically (no API key, no cost). The result shapes mirror the real ones, simplified:
 * every result carries the custom_id you chose and a type — succeeded | errored | expired.
 * With the real SDK the calls are client.messages.batches.create({ requests: [{ custom_id, params }] }),
 * .retrieve(id) until processing_status === "ended", then .results(id).
 *
 * The run: 100 documents go in. Results come back in a different order. 4 documents were too big
 * for the context window (errored), 3 expired before they were processed.
 *
 *   1. Join results to documents — by POSITION (wrong) and by custom_id (right).
 *   2. Triage by custom_id and build the resubmission batch: expired documents go back unchanged;
 *      oversized ones are split into chunks. Succeeded documents are never sent again.
 *   3. SLA arithmetic: worst case = submission window + 24 h of processing.
 *
 * Run from the app, or: npx tsx labs/arch-day17-batch-triage.ts
 */

// ── The pretend platform ────────────────────────────────────────────────────────────────────
const CONTEXT_LIMIT_TOKENS = 1_000_000; // what one request can hold in this simulation
const CHUNK_TOKENS = 900_000; // chunk size we choose, leaving room for the prompt and the output

interface Doc { custom_id: string; tokens: number }
type BatchResult =
  | { custom_id: string; result: { type: "succeeded"; extracted_for: string } }
  | { custom_id: string; result: { type: "errored"; error: { type: "invalid_request_error"; message: string } } }
  | { custom_id: string; result: { type: "expired" } };

const OVERSIZED: Record<string, number> = { "doc-017": 2_400_000, "doc-042": 2_500_000, "doc-066": 2_600_000, "doc-091": 2_700_000 };
const EXPIRES = new Set(["doc-008", "doc-055", "doc-073"]);

const docs: Doc[] = Array.from({ length: 100 }, (_, i) => {
  const custom_id = `doc-${String(i + 1).padStart(3, "0")}`;
  return { custom_id, tokens: OVERSIZED[custom_id] ?? 40_000 };
});

/** A seeded shuffle: the same "random" order on every run, so the numbers below never change. */
function shuffled<T>(xs: T[], seed: number): T[] {
  const out = [...xs];
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The simulated batch: one result per request, in NO guaranteed order. */
function runBatch(requests: Doc[], round: number): BatchResult[] {
  const results = requests.map((d): BatchResult => {
    if (d.tokens > CONTEXT_LIMIT_TOKENS) {
      return { custom_id: d.custom_id, result: { type: "errored", error: { type: "invalid_request_error", message: "prompt is too long" } } };
    }
    if (round === 1 && EXPIRES.has(d.custom_id)) return { custom_id: d.custom_id, result: { type: "expired" } };
    return { custom_id: d.custom_id, result: { type: "succeeded", extracted_for: d.custom_id } };
  });
  return shuffled(results, 2026 + round);
}

// ════════════════ 1 · Join ════════════════
const results = runBatch(docs, 1);
console.log(`ROUND 1 · submitted ${docs.length} requests · got ${results.length} results back, in a different order\n`);

// A. By position: assume results[i] belongs to docs[i].
const wrongByPosition = docs.filter((d, i) => results[i].custom_id !== d.custom_id).length;
// B. By custom_id: build a lookup, ask for each document's own result.
const byId = new Map(results.map((r) => [r.custom_id, r]));
const wrongById = docs.filter((d) => byId.get(d.custom_id)?.custom_id !== d.custom_id).length;
console.log(`  A. join by position   → ${wrongByPosition} of ${docs.length} documents paired with another document's result`);
console.log(`  B. join by custom_id  → ${wrongById} of ${docs.length} documents paired with another document's result\n`);

// ════════════════ 2 · Triage and resubmit only the failures ════════════════
const count = (t: BatchResult["result"]["type"]) => results.filter((r) => r.result.type === t).length;
console.log(`  succeeded ${count("succeeded")} · errored ${count("errored")} · expired ${count("expired")}`);

const resubmit: Doc[] = [];
for (const d of docs) {
  const r = byId.get(d.custom_id)!;
  if (r.result.type === "succeeded") continue; // done: never pay for it twice
  if (r.result.type === "expired") {
    resubmit.push(d); // nothing wrong with the request: send it again unchanged
    console.log(`  ${d.custom_id} expired → resubmit unchanged`);
  } else {
    // errored + invalid_request: the SAME request would fail the SAME way. Change it first.
    const parts = Math.ceil(d.tokens / CHUNK_TOKENS);
    for (let p = 1; p <= parts; p++) {
      resubmit.push({ custom_id: `${d.custom_id}#${p}of${parts}`, tokens: Math.ceil(d.tokens / parts) });
    }
    console.log(`  ${d.custom_id} errored (${r.result.error.message}, ${(d.tokens / 1e6).toFixed(1)}M tokens) → ${parts} chunks`);
  }
}
console.log(`\n  resubmission batch: ${resubmit.length} requests  (resubmitting everything would be ${docs.length})`);

const round2 = runBatch(resubmit, 2);
const round2Failed = round2.filter((r) => r.result.type !== "succeeded").length;
// Chunk ids carry the parent id before '#': that is how the pieces are merged back.
// A chunked document is complete only when ALL of its chunks succeeded.
const finished = new Set(results.filter((r) => r.result.type === "succeeded").map((r) => r.custom_id));
const parents = new Set(resubmit.map((d) => d.custom_id.split("#")[0]));
for (const parent of parents) {
  const mine = round2.filter((r) => r.custom_id.split("#")[0] === parent);
  if (mine.every((r) => r.result.type === "succeeded")) finished.add(parent);
}
console.log(`ROUND 2 · ${round2.length} results · ${round2Failed} failed · documents complete: ${finished.size} of ${docs.length}\n`);

// ════════════════ 3 · SLA arithmetic ════════════════
const PROCESSING_MAX_H = 24; // the window the API allows; no guaranteed latency inside it
const SLA_H = 30; // "every document is extracted within 30 hours of arriving"
console.log(`SLA · results promised ${SLA_H} h after a document arrives · batch processing can take up to ${PROCESSING_MAX_H} h\n`);
console.log("  submit every   worst wait before submission + processing = worst case   verdict");
for (const windowH of [4, 6, 8, 24]) {
  const worst = windowH + PROCESSING_MAX_H; // a document that arrives just after a submission waits a full window
  const verdict = worst < SLA_H ? `meets it, ${SLA_H - worst} h to spare` : worst === SLA_H ? "meets it with zero margin" : `misses it by ${worst - SLA_H} h`;
  console.log(`  ${String(windowH).padStart(4)} h        ${String(windowH).padStart(4)} h + ${PROCESSING_MAX_H} h = ${String(worst).padStart(2)} h                              ${verdict}`);
}
console.log(
  "\n  A resubmitted document starts a new wait of up to 24 h. That is why prompts are refined on a" +
    "\n  small sample BEFORE the big batch: first-pass success is what keeps documents inside the SLA.",
);
