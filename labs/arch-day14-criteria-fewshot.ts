/**
 * Architect lab 14 · Explicit criteria and few-shot examples vs "be conservative"
 *
 * Scenario 5 (Claude Code for CI): an automated reviewer that developers have stopped trusting.
 *
 * PART 1 (no API, fully deterministic) — a log of 50 past findings, each with the category the
 *   reviewer gave it, the confidence the reviewer reported, and what the developer did with it
 *   (accepted or dismissed). Two ways to cut the noise are applied to the SAME log:
 *     A. confidence filter   keep only findings with confidence ≥ 0.8
 *     B. category switch     turn off the categories developers dismiss most, keep the rest
 *   Precision = accepted ÷ shown. Watch what each filter does to precision AND to real issues lost.
 *
 * PART 2 (live API) — the same 15-line diff reviewed with two prompts:
 *     VAGUE     "Review this code. Be conservative: only report high-confidence findings."
 *     EXPLICIT  what to report (bugs, security), what to skip (style, naming, local patterns),
 *               severity defined with a code example per level, and two few-shot examples: one
 *               genuine issue in the exact output format, one acceptable pattern with the reason
 *               it is NOT reported.
 *   The diff has 2 seeded real issues (lines 9 and 14) and 3 pieces of nit bait.
 *   Part 2 depends on the model, so counts can vary run to run; Part 1 never does. Current models
 *   often skip the bait under BOTH prompts. The script compares the two counts and says which
 *   case you got, instead of printing the same conclusion either way.
 *
 * Builds toward the guide's Exercise 3 (few-shot examples) and task statements 4.1 / 4.2.
 * Run from the app, or: npx tsx labs/arch-day14-criteria-fewshot.ts
 */
import Anthropic from "@anthropic-ai/sdk";

// ════════════════ PART 1 · the dismissal log (deterministic) ════════════════
type Category = "bug" | "security" | "comment_accuracy" | "style";
interface Logged { category: Category; confidence: number; accepted: boolean }

// [category, accepted?, confidence, how many]. A constructed log with one realistic property:
// the reviewer is just as confident about its nits as about its bugs.
const SPEC: [Category, boolean, number, number][] = [
  ["bug", true, 0.9, 6], ["bug", true, 0.7, 5], ["bug", false, 0.9, 1],
  ["security", true, 0.9, 3], ["security", true, 0.7, 2], ["security", false, 0.9, 1],
  ["comment_accuracy", true, 0.9, 2], ["comment_accuracy", true, 0.7, 1],
  ["comment_accuracy", false, 0.9, 14], ["comment_accuracy", false, 0.7, 3],
  ["style", true, 0.9, 1], ["style", true, 0.7, 1], ["style", false, 0.9, 8], ["style", false, 0.7, 2],
];
const LOG: Logged[] = SPEC.flatMap(([category, accepted, confidence, count]) =>
  Array.from({ length: count }, () => ({ category, accepted, confidence })),
);

const pct = (a: number, b: number) => (b === 0 ? "  –" : `${Math.round((100 * a) / b)}%`.padStart(4));
const accepted = (xs: Logged[]) => xs.filter((x) => x.accepted).length;
const realTotal = accepted(LOG);

console.log("PART 1 · 50 logged findings: which filter restores trust?\n");
console.log("  category           shown  accepted  precision");
for (const c of ["bug", "security", "comment_accuracy", "style"] as Category[]) {
  const xs = LOG.filter((x) => x.category === c);
  console.log(`  ${c.padEnd(18)} ${String(xs.length).padStart(5)}  ${String(accepted(xs)).padStart(8)}  ${pct(accepted(xs), xs.length)}`);
}

function report(label: string, kept: Logged[]) {
  const ok = accepted(kept);
  console.log(`  ${label.padEnd(44)} shown ${String(kept.length).padStart(2)} · accepted ${String(ok).padStart(2)} · precision ${pct(ok, kept.length)} · real issues lost ${realTotal - ok}`);
}
console.log("");
report("no filter", LOG);
report("A. confidence ≥ 0.8", LOG.filter((x) => x.confidence >= 0.8));
// A category is "noisy" when developers dismiss more than half of it. Computed, not hard-coded.
const noisy = (["bug", "security", "comment_accuracy", "style"] as Category[]).filter((c) => {
  const xs = LOG.filter((x) => x.category === c);
  return accepted(xs) / xs.length < 0.5;
});
report(`B. disable [${noisy.join(", ")}]`, LOG.filter((x) => !noisy.includes(x.category)));
console.log(
  "\n  The confidence filter threw away real bugs and kept the confident nits. The category switch is" +
    "\n  temporary: those categories come back once their prompts have explicit criteria (Part 2).\n",
);

// ════════════════ PART 2 · the same diff, two prompts (live) ════════════════
if (!process.env.ANTHROPIC_API_KEY) {
  console.log("PART 2 skipped. No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}
const client = new Anthropic();
const MODEL = "claude-haiku-5-5";

const DIFF = `
 1  // Returns the orders of one customer, newest first.
 2  export async function listOrders(db: Db, customerId: string, limit: number) {
 3    // tmp holds the rows before we map them
 4    const tmp = [];
 5    // NOTE: plain for-loop on purpose, this file avoids .map() for readability
 6    const sql =
 7      "SELECT id, total, placed_at FROM orders WHERE customer_id = '" +
 8      customerId +
 9      "' ORDER BY placed_at DESC";          // (string-built SQL)
10    const rows = await db.query(sql);
11    for (let i = 0; i < rows.length; i++) {
12      tmp.push({ id: rows[i].id, total: rows[i].total });
13    }
14    return tmp.slice(0, limit - 1);          // (returns one row fewer than asked)
15  }
`.trim();
const REAL_LINES = new Set([9, 14]); // 9 → SQL injection (lines 6–9), 14 → off-by-one
const isReal = (line: number) => REAL_LINES.has(line) || (line >= 6 && line <= 9);

const reportTool: Anthropic.Tool = {
  name: "report_findings",
  description: "Report the review findings for the diff. Return an empty list when nothing should be reported.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["findings"],
    properties: {
      findings: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["line", "category", "severity", "issue", "suggested_fix"],
          properties: {
            line: { type: "integer", description: "Line number in the diff." },
            category: { type: "string", enum: ["bug", "security", "comment_accuracy", "style", "other"] },
            severity: { type: "string", enum: ["critical", "major", "minor"] },
            issue: { type: "string" },
            suggested_fix: { type: "string" },
          },
        },
      },
    },
  },
};

const VAGUE = "Review this code change and report any problems you find. Be conservative: only report high-confidence findings.";

const EXPLICIT = `Review this code change.

REPORT only:
- bug: the code does something different from what its name, signature or comment promises, on some input.
- security: untrusted input reaches a query, a shell, a path or a template without parameterization or escaping.
- comment_accuracy: ONLY when the behavior a comment claims contradicts what the code actually does.

SKIP (do not report at all): naming, formatting, style preferences, missing comments, and patterns the
file deliberately uses, even if you would write them differently.

Severity:
- critical: data loss or a security hole. Example: \`db.query("… WHERE id = " + req.params.id)\`
- major: wrong result on normal input. Example: \`items.slice(1)\` where every item was requested
- minor: wrong result only on a rare input. Example: no guard for an empty array before \`arr[0]\`

<example>
Code:  12  const last = pages[pages.length];   // last page
Finding: line 12 · bug · major · issue: index is one past the end, so last is always undefined ·
suggested_fix: pages[pages.length - 1]
Why reported: the code contradicts what the comment and the name promise.
</example>
<example>
Code:  30  let i = 0; while (i < n) { total += xs[i]; i++; }   // loop kept simple
Finding: none.
Why not reported: a while-loop instead of reduce() is a local style choice; the result is correct.
</example>`;

async function review(label: string, instructions: string) {
  const r = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    tools: [reportTool],
    tool_choice: { type: "tool", name: "report_findings" }, // forced: we always get the structured list
    messages: [{ role: "user", content: `${instructions}\n\n<diff>\n${DIFF}\n</diff>` }],
  });
  const call = r.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  if (r.stop_reason !== "tool_use" || !call) {
    console.log(`  ${label}: no usable tool call (stop_reason=${r.stop_reason})`);
    return undefined;
  }
  const findings = (call.input as { findings: { line: number; category: string; severity: string; issue: string }[] }).findings;
  const real = findings.filter((f) => isReal(f.line)).length;
  console.log(`  ${label}: ${findings.length} findings · ${real} on the seeded issues · ${findings.length - real} extra`);
  for (const f of findings) {
    console.log(`     ${isReal(f.line) ? "✓" : "·"} line ${String(f.line).padStart(2)} ${f.category}/${f.severity} — ${f.issue.slice(0, 84)}`);
  }
  return { real, extra: findings.length - real };
}

console.log("PART 2 · same diff, two prompts (2 seeded real issues; ✓ = on a seeded issue, · = extra)\n");
const vague = await review("VAGUE   ", VAGUE);
const explicit = await review("EXPLICIT", EXPLICIT);

// The conclusion follows the measured counts. It is not printed regardless of what happened.
if (!vague || !explicit) {
  console.log("\nOne of the two reviews returned no findings list, so there is nothing to compare. Run again.");
} else if (vague.extra > explicit.extra) {
  console.log(
    `\nThis run: VAGUE reported ${vague.extra} extra finding(s), EXPLICIT ${explicit.extra}. "Be conservative" gives the model` +
      "\nno category to skip. Criteria name what to report and what to skip; the examples show the format" +
      "\nand the reasoning for the borderline case.",
  );
} else if (vague.extra === explicit.extra) {
  console.log(
    `\nThis run: no difference (${vague.extra} extra finding(s) under each prompt). This model skipped the nit bait` +
      "\neven with the vague prompt, so this small diff does not separate the two. The durable evidence is" +
      "\nPart 1: on logged data, the confidence filter kept the nits and lost real bugs. What the criteria" +
      "\nadd is that the skip rule is written down, instead of depending on the model and the diff.",
  );
} else {
  console.log(
    `\nThis run: EXPLICIT reported more extra findings (${explicit.extra}) than VAGUE (${vague.extra}). Read the "·" lines:` +
      "\nif they are in a category the criteria say to skip, the criteria need a sharper rule or example.",
  );
}
