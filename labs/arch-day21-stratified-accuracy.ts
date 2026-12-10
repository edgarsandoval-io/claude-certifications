/**
 * Architect lab 21 · 97% overall — where are the errors?
 *
 * Builds toward the guide's Exercise 3 (last step: human review routing) and task statement 5.5.
 * No API calls: everything is computed on a fixed labeled validation set, so every run prints
 * the same numbers.
 *
 * The set: 1,000 documents of three types, four extracted fields each = 4,000 extractions.
 * A human has labeled every one correct or wrong, and the model attached a confidence to each.
 *
 * Part 1 — the same labeled set, measured three ways: overall, by segment, by cell.
 * Part 2 — "auto-accept everything with confidence ≥ 0.90" vs a threshold calibrated per cell.
 * Part 3 — a weekly review budget of 120 extractions: uniform sample vs stratified sample.
 *
 * Run from the app, or: npx tsx labs/arch-day21-stratified-accuracy.ts
 */

const AUTO_ACCEPT_CONFIDENCE = 0.9; // extractions at or above this skip human review
const REQUIRED_ACCURACY = 0.98; // ← what a cell must show on labeled data before it is automated
const WEEKLY_REVIEW_BUDGET = 120; // extractions a reviewer can spot-check each week

type DocType = "typed invoice" | "emailed receipt" | "handwritten form";
type Field = "total_amount" | "date" | "vendor_name" | "tax_id";
type Extraction = { docType: DocType; field: Field; correct: boolean; confidence: number };

// ── The labeled validation set, defined cell by cell (document type × field) ───────────────
// n = extractions in the cell; wrong = labeled wrong by a human;
// wrongHigh = wrong AND the model was highly confident; correctLow = correct but low confidence.
const CELLS: { docType: DocType; field: Field; n: number; wrong: number; wrongHigh: number; correctLow: number }[] = [
  { docType: "typed invoice", field: "total_amount", n: 600, wrong: 3, wrongHigh: 1, correctLow: 27 },
  { docType: "typed invoice", field: "date", n: 600, wrong: 3, wrongHigh: 1, correctLow: 27 },
  { docType: "typed invoice", field: "vendor_name", n: 600, wrong: 6, wrongHigh: 2, correctLow: 34 },
  { docType: "typed invoice", field: "tax_id", n: 600, wrong: 6, wrongHigh: 2, correctLow: 34 },
  { docType: "emailed receipt", field: "total_amount", n: 300, wrong: 3, wrongHigh: 1, correctLow: 17 },
  { docType: "emailed receipt", field: "date", n: 300, wrong: 6, wrongHigh: 2, correctLow: 24 },
  { docType: "emailed receipt", field: "vendor_name", n: 300, wrong: 6, wrongHigh: 2, correctLow: 24 },
  { docType: "emailed receipt", field: "tax_id", n: 300, wrong: 9, wrongHigh: 3, correctLow: 31 },
  { docType: "handwritten form", field: "total_amount", n: 100, wrong: 8, wrongHigh: 3, correctLow: 12 },
  { docType: "handwritten form", field: "date", n: 100, wrong: 12, wrongHigh: 6, correctLow: 18 },
  { docType: "handwritten form", field: "vendor_name", n: 100, wrong: 14, wrongHigh: 7, correctLow: 16 },
  // The cell the aggregate hides: often wrong, and usually confident about it.
  { docType: "handwritten form", field: "tax_id", n: 100, wrong: 44, wrongHigh: 30, correctLow: 6 },
];

// Expand the cells into individual labeled extractions, as a real validation set would be stored.
const HIGH = 0.95, LOW = 0.7;
const SET: Extraction[] = CELLS.flatMap((c) => {
  const row = (correct: boolean, confidence: number, count: number): Extraction[] =>
    Array.from({ length: count }, () => ({ docType: c.docType, field: c.field, correct, confidence }));
  const correct = c.n - c.wrong;
  return [
    ...row(true, HIGH, correct - c.correctLow),
    ...row(true, LOW, c.correctLow),
    ...row(false, HIGH, c.wrongHigh),
    ...row(false, LOW, c.wrong - c.wrongHigh),
  ];
});

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const accuracy = (rows: Extraction[]) => rows.filter((r) => r.correct).length / rows.length;
const DOC_TYPES = [...new Set(CELLS.map((c) => c.docType))];
const FIELDS = [...new Set(CELLS.map((c) => c.field))];
const cell = (d: DocType, f: Field) => SET.filter((r) => r.docType === d && r.field === f);

// ─────────────────────────────────────────────────────────────────────────────
// PART 1 · One labeled set, three levels of detail
// ─────────────────────────────────────────────────────────────────────────────
console.log("── Part 1 · accuracy on the labeled validation set ──");
console.log(`  overall: ${pct(accuracy(SET))}  (${SET.filter((r) => !r.correct).length} wrong of ${SET.length})\n`);

console.log("  by document type:");
for (const d of DOC_TYPES) {
  const rows = SET.filter((r) => r.docType === d);
  console.log(`    ${d.padEnd(17)} ${pct(accuracy(rows)).padStart(6)}   (${(rows.length / SET.length * 100).toFixed(0)}% of volume)`);
}
console.log("\n  by field:");
for (const f of FIELDS) console.log(`    ${f.padEnd(17)} ${pct(accuracy(SET.filter((r) => r.field === f))).padStart(6)}`);

console.log("\n  by document type × field:");
console.table(Object.fromEntries(DOC_TYPES.map((d) => [d, Object.fromEntries(FIELDS.map((f) => [f, pct(accuracy(cell(d, f)))]))])));

const worst = CELLS.map((c) => ({ c, acc: accuracy(cell(c.docType, c.field)) })).sort((a, b) => a.acc - b.acc)[0];
console.log(`  worst cell: ${worst.c.docType} × ${worst.c.field} = ${pct(worst.acc)}, inside an overall ${pct(accuracy(SET))}`);

// ─────────────────────────────────────────────────────────────────────────────
// PART 2 · Who may skip review? One global rule vs a rule calibrated per cell
// ─────────────────────────────────────────────────────────────────────────────
const isHigh = (r: Extraction) => r.confidence >= AUTO_ACCEPT_CONFIDENCE;
const high = SET.filter(isHigh);

console.log("\n── Part 2 · is high confidence trustworthy? Measured, not assumed ──");
console.log(`  all extractions with confidence ≥ ${AUTO_ACCEPT_CONFIDENCE}: ${high.length}, accuracy ${pct(accuracy(high))}  ← looks safe to automate`);
console.log("  the same number, per cell (accuracy among high-confidence extractions only):");
const calibration = CELLS.map((c) => {
  const rows = cell(c.docType, c.field).filter(isHigh);
  const acc = accuracy(rows);
  return { c, highCount: rows.length, wrongHigh: rows.filter((r) => !r.correct).length, acc, automate: acc >= REQUIRED_ACCURACY };
});
for (const k of calibration) {
  console.log(`    ${k.c.docType.padEnd(17)} ${k.c.field.padEnd(13)} ${pct(k.acc).padStart(6)}  → ${k.automate ? "auto-accept when confident" : "REVIEW ALL (confidence is not calibrated here)"}`);
}

// Policy 1: one global threshold. Policy 2: the threshold applies only where labeled data backs it.
const automatedCells = new Set(calibration.filter((k) => k.automate).map((k) => `${k.c.docType}|${k.c.field}`));
const policy1 = high;
const policy2 = high.filter((r) => automatedCells.has(`${r.docType}|${r.field}`));
const describe = (accepted: Extraction[]) => ({
  "auto-accepted": accepted.length,
  "sent to human review": SET.length - accepted.length,
  "wrong values shipped unreviewed": accepted.filter((r) => !r.correct).length,
});
console.log("");
console.table({
  [`1 · confidence ≥ ${AUTO_ACCEPT_CONFIDENCE} everywhere`]: describe(policy1),
  [`2 · only in cells ≥ ${pct(REQUIRED_ACCURACY)} on labeled data`]: describe(policy2),
});

// ─────────────────────────────────────────────────────────────────────────────
// PART 3 · Watching the auto-accepted stream: uniform vs stratified sampling
// ─────────────────────────────────────────────────────────────────────────────
// Suppose policy 1 is live. Reviewers can spot-check WEEKLY_REVIEW_BUDGET auto-accepted
// extractions a week. Where do those checks land? (Expected values, no randomness.)
console.log(`── Part 3 · ${WEEKLY_REVIEW_BUDGET} spot-checks a week on the auto-accepted stream ──`);
const perCellStratified = WEEKLY_REVIEW_BUDGET / CELLS.length;
console.log("  cell".padEnd(36) + "uniform sample".padEnd(18) + "stratified sample".padEnd(20) + "errors you expect to see (uniform → stratified)");
for (const k of calibration) {
  const uniform = (WEEKLY_REVIEW_BUDGET * k.highCount) / high.length;
  const errRate = k.wrongHigh / k.highCount;
  console.log(
    `  ${(k.c.docType + " × " + k.c.field).padEnd(34)}` +
      `${uniform.toFixed(1).padStart(6)} checks`.padEnd(18) +
      `${perCellStratified.toFixed(0).padStart(6)} checks`.padEnd(20) +
      `${(uniform * errRate).toFixed(2)} → ${(perCellStratified * errRate).toFixed(2)}`,
  );
}
console.log("\n  A uniform sample mirrors the volume, so the small, failing segment gets almost no checks.");
console.log("  A stratified sample gives every segment a fixed share: enough to measure each one, and to notice a new error pattern in any of them.");
