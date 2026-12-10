/**
 * Architect lab 13 · A review the pipeline can post
 *
 * A CI job cannot read prose. To post inline comments on a pull request, the next step of the
 * pipeline needs each finding as fields: file, line, severity, issue.
 *
 * We play the review job twice with the Agent SDK, the engine behind `claude -p`:
 *   Run A  prompt only                       ≈  claude -p "Review …"
 *   Run B  the same prompt + a JSON Schema   ≈  claude -p "Review …" --output-format json --json-schema '{…}'
 * After each run the SAME pipeline step tries to post one comment per finding. It reads only the
 * result's `structured_output` field and never tries to interpret text.
 *
 * Project context comes from the repository, as it must in CI: the sandbox CLAUDE.md holds the
 * team's review criteria, and the run loads it because settingSources includes "project".
 * (No --bare equivalent here: a run that skips CLAUDE.md would review without the criteria.)
 *
 * Run from the app, or: npx tsx labs/arch-day13-ci-review.ts
 */
import { query, type Options } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

// Every run gets a clean, throwaway working directory (set by the Kōan runner).
const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
const repo = path.join(sandbox, "repo");

function write(relPath: string, lines: string[]) {
  const file = path.join(repo, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join("\n") + "\n");
  console.log(`  wrote repo/${relPath}`);
}

console.log("Setting up a tiny repository in the sandbox:");

// The project context a CI run gets. Nobody is there to paste review criteria into a chat.
write("CLAUDE.md", [
  "# Review criteria",
  "",
  "When reviewing code in this repository:",
  "- Report only defects that produce a wrong result or a crash, and security problems.",
  "- Do not report style: naming, `var` vs `let`, formatting and missing comments are handled by the linter.",
  "- Give the exact line number of each finding.",
]);

// Two planted bugs (lines 3 and 8) and one style nit (line 2) that the criteria say to skip.
write("src/discount.ts", [
  "export function applyDiscount(total: number, percent: number): number {",
  "  var x = (total * percent) / 100;",
  "  return total + x;",
  "}",
  "",
  "export function averageItemPrice(prices: number[]): number {",
  "  let sum = 0;",
  "  for (let i = 0; i <= prices.length; i++) sum += prices[i];",
  "  return sum / prices.length;",
  "}",
]);

console.log("  (the \"project\" source also reads CLAUDE.md files in directories ABOVE the sandbox, if you keep any there)");

const PROMPT = "Review src/discount.ts. applyDiscount must reduce the total by the given percentage; averageItemPrice must return the mean of the prices.";

// The contract for run B: what the posting step needs, and nothing else.
const FINDINGS_SCHEMA = {
  type: "object",
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          file: { type: "string" },
          line: { type: "integer" },
          severity: { type: "string", enum: ["bug", "security"] },
          issue: { type: "string" },
        },
        required: ["file", "line", "severity", "issue"],
        additionalProperties: false,
      },
    },
  },
  required: ["findings"],
  additionalProperties: false,
};

type Finding = { file: string; line: number; severity: string; issue: string };

/** The next step of the pipeline. It is plain code: it can loop over fields, it cannot read an essay. */
function postInlineComments(structured: unknown): number {
  const findings = (structured as { findings?: Finding[] } | undefined)?.findings;
  if (!Array.isArray(findings)) {
    console.log("  pipeline: no structured_output on the result → nothing to loop over → 0 comments posted");
    return 0;
  }
  for (const f of findings) {
    console.log(`  pipeline: would post inline comment at ${f.file}:${f.line} [${f.severity}] ${String(f.issue).slice(0, 90)}`);
  }
  console.log(`  pipeline: ${findings.length} comment(s) posted`);
  return findings.length;
}

async function run(label: string, outputFormat: Options["outputFormat"]) {
  console.log(`\n── ${label}`);
  let text = "";
  let structured: unknown;

  try {
    for await (const message of query({
      prompt: PROMPT,
      options: {
        cwd: repo,
        model: "claude-haiku-5-5",
        settingSources: ["project"], // loads repo/CLAUDE.md: the review criteria
        outputFormat, // ← the ONLY difference between the two runs
        allowedTools: ["Read", "Glob", "Grep"], // a reviewer reads
        disallowedTools: ["Bash", "Write", "Edit", "NotebookEdit", "WebFetch", "WebSearch", "Agent"], // …and does nothing else
        permissionMode: "dontAsk", // CI: nobody can answer a prompt, so anything unapproved is denied
        maxTurns: 8,
        maxBudgetUsd: 0.15,
      },
    })) {
      if (message.type === "result") {
        if (message.subtype === "success") {
          text = message.result;
          structured = message.structured_output; // present only when a schema was requested
        }
        console.log(`  result: ${message.subtype} · turns ${message.num_turns} · est. cost $${message.total_cost_usd.toFixed(4)}`);
      }
    }
  } catch (error) {
    // A one-shot query() throws after yielding an error result (e.g. maxTurns was hit).
    console.log(`  query ended with an error: ${error instanceof Error ? error.message : String(error)}`);
  }

  console.log(`  result text (first 240 chars): ${text.replace(/\s+/g, " ").slice(0, 240) || "(empty)"}`);
  console.log(`  structured_output present? ${structured === undefined ? "no" : "YES"}`);
  return postInlineComments(structured);
}

const a = await run("Run A: prompt only  (≈ claude -p \"…\")", undefined);
const b = await run("Run B: prompt + schema  (≈ claude -p \"…\" --output-format json --json-schema '{…}')", { type: "json_schema", schema: FINDINGS_SCHEMA });

console.log("\nSummary");
console.log(`  Run A (prose)   → inline comments the pipeline could post: ${a}`);
console.log(`  Run B (schema)  → inline comments the pipeline could post: ${b}`);
console.log(
  "\nRun A's review may be just as good. It is only unusable by a script. Enforce the shape at the\n" +
    "source instead of parsing prose downstream, and keep the review criteria in CLAUDE.md, where a\n" +
    "fresh CI checkout finds them.",
);
