/**
 * Architect Lab 04 · Per-file passes, then one integration pass
 *
 * A three-file pull request is reviewed as a fixed prompt chain:
 *
 *   Step 1 · three PER-FILE passes, in parallel. Each request contains exactly one file and
 *            returns local findings plus two short notes: what the file PROVIDES to other files
 *            and what it ASSUMES about the functions it imports. Both notes must name the UNIT
 *            (cents or dollars) of every money value, because a unit is exactly the kind of
 *            fact that looks fine inside one file.
 *   Step 2 · one INTEGRATION pass. It receives only the notes from step 1 (not the files) and
 *            looks for one thing: places where one file assumes what another does not provide.
 *            The code then checks whether its output names the cents-vs-dollars mismatch and
 *            prints yes or no, so a miss is visible instead of assumed away.
 *
 * Two bugs are planted:
 *   · a LOCAL one in discount.ts (a percentage that is never divided by 100)
 *   · a CROSS-FILE one: pricing.ts returns integer cents, cart.ts formats the number as dollars.
 *     Neither file is wrong on its own.
 *
 * The chain is fixed in code: you decided the steps, the model fills each one. That is the right
 * shape for a predictable, multi-aspect review. (An open-ended investigation would need the
 * opposite: a plan that changes with what each step discovers.)
 *
 * Run from the app, or: npx tsx labs/arch-day04-review-passes.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";

// ── The pull request ──────────────────────────────────────────────────────────────────────────
const FILES: Record<string, string> = {
  "pricing.ts": [
    'const PRICES = new Map<string, number>([["desk", 80000], ["lamp", 4500]]); // integer cents',
    "",
    "/** Unit price in integer cents. 0 when the SKU is unknown. */",
    "export function priceOf(sku: string): number {",
    "  return PRICES.get(sku) ?? 0;",
    "}",
  ].join("\n"),
  "cart.ts": [
    'import { priceOf } from "./pricing";',
    "",
    "export interface Line { sku: string; qty: number }",
    "",
    '/** Cart total formatted for display, for example "$129.99". */',
    "export function cartTotal(lines: Line[]): string {",
    "  let total = 0;",
    "  for (const line of lines) total += priceOf(line.sku) * line.qty;",
    '  return "$" + total.toFixed(2);',
    "}",
  ].join("\n"),
  "discount.ts": [
    "/** Applies a percentage discount (0 to 100) to an amount and returns the reduced amount. */",
    "export function applyDiscount(amount: number, percent: number): number {",
    "  if (percent < 0 || percent > 100) return amount;",
    "  return amount - amount * percent;",
    "}",
  ].join("\n"),
};

const textOf = (m: Anthropic.Message) => m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
const indent = (s: string) => s.split("\n").map((l) => `      ${l}`).join("\n");

// ── Step 1 · per-file passes ──────────────────────────────────────────────────────────────────
const PER_FILE_SYSTEM =
  "You review ONE file of a pull request. You cannot see any other file, so do not guess what they contain. " +
  "Reply with exactly three lines, each at most 40 words:\n" +
  "LOCAL: bugs you can prove from this file alone, or 'none'\n" +
  "PROVIDES: for each export, its return type and, for every money value, the UNIT it is in (cents or dollars), as this file states it\n" +
  "ASSUMES: for each imported function, the UNIT (cents or dollars) this file treats its return value as, judged only from how this file computes with it and displays it, or 'no imports'";

interface PassResult { file: string; sees: string[]; notes: string }

async function perFilePass(file: string): Promise<PassResult> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1200,
    system: PER_FILE_SYSTEM,
    messages: [{ role: "user", content: `File: ${file}\n\n${FILES[file]}` }], // exactly one file per request
  });
  return { file, sees: [file], notes: textOf(response) };
}

console.log("Step 1 · per-file passes (three requests, in parallel)");
const passes = await Promise.all(Object.keys(FILES).map(perFilePass));
for (const p of passes) console.log(`   [${p.file}] this request saw: ${p.sees.join(", ")}\n${indent(p.notes)}`);

// ── Step 2 · integration pass: the output of step 1 is the input of step 2 ────────────────────
const INTEGRATION_SYSTEM =
  "You run the cross-file pass of a code review. You receive the PROVIDES and ASSUMES notes written by per-file reviewers, not the files. " +
  "Report only mismatches BETWEEN files: a place where one file ASSUMES something (a type, a unit) that another file does not PROVIDE. " +
  "One line per mismatch, in the form 'fileA <-> fileB: what disagrees and what the user would see'. Ignore local bugs. If there is no mismatch, reply 'none'.";

const integrationInput = passes.map((p) => `### ${p.file}\n${p.notes}`).join("\n\n");
const integration = await client.messages.create({
  model: MODEL,
  max_tokens: 1200,
  system: INTEGRATION_SYSTEM,
  messages: [{ role: "user", content: integrationInput }],
});
const integrationSees = passes.map((p) => p.file);

const integrationText = textOf(integration);

console.log(`\nStep 2 · integration pass (one request) — it saw the notes for: ${integrationSees.join(", ")}`);
console.log(indent(integrationText));

// ── Did the chain do its job? Checked in code, not assumed. ───────────────────────────────────
const notesOf = (file: string) => passes.find((p) => p.file === file)?.notes ?? "";
const lineOf = (notes: string, label: string) => notes.split("\n").find((l) => l.trim().toUpperCase().startsWith(label)) ?? "";
const pricingSaysCents = /cent/i.test(lineOf(notesOf("pricing.ts"), "PROVIDES"));
const cartSaysDollars = /dollar/i.test(lineOf(notesOf("cart.ts"), "ASSUMES"));
const mismatchReported = /cent/i.test(integrationText) && /dollar/i.test(integrationText);

const needsBoth = (sees: string[]) => sees.includes("pricing.ts") && sees.includes("cart.ts");
const perFileWithBoth = passes.filter((p) => needsBoth(p.sees)).length;

console.log("\nThe cents-vs-dollars bug needs pricing.ts AND cart.ts side by side.");
console.log(`   per-file passes that had both in context: ${perFileWithBoth} of ${passes.length}`);
console.log(`   integration pass had both sides (as notes): ${needsBoth(integrationSees) ? "yes" : "no"}`);
console.log(`   pricing.ts PROVIDES note names cents: ${pricingSaysCents ? "yes" : "no"} · cart.ts ASSUMES note names dollars: ${cartSaysDollars ? "yes" : "no"}`);
console.log(`   cents-vs-dollars mismatch reported by the integration pass: ${mismatchReported ? "yes" : "no"}`);

if (mismatchReported) {
  console.log("\nEach step had one narrow job. The per-file passes go deep on one file and write down units; the integration pass only compares what the files promise each other.");
} else if (!pricingSaysCents || !cartSaysDollars) {
  console.log("\nThe integration pass missed it because a per-file note left the unit out. It only knows what the notes say: the quality of step 2 is capped by what step 1 hands over.");
} else {
  console.log("\nBoth notes named their unit and the integration pass still did not report the mismatch. Run again; if it repeats, tighten the integration prompt.");
}
