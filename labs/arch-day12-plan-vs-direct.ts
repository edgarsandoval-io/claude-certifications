/**
 * Architect lab 12 · The same small change, planned and direct
 *
 * Plan mode: Claude explores and designs; nothing is edited until the plan is approved.
 * Direct execution: Claude makes the change right away.
 *
 * The task here is deliberately tiny (add one date check to one function), which is the exam
 * guide's example of a change for DIRECT execution. We run it both ways on fresh copies of a file:
 *   Run A  permissionMode: "plan"         → Claude reads, then writes a PLAN FILE instead of editing
 *                                           the source. If it does try to edit a source file, the
 *                                           edit is sent to our approval callback, which says no.
 *   Run B  permissionMode: "acceptEdits"  → edits inside the working directory are applied
 * and then compare each copy with the original, byte for byte.
 *
 * Where the plan goes: by default Claude Code writes plan files to ~/.claude/plans/ in your real
 * home directory. This lab sets the `plansDirectory` setting so that the plan lands in the sandbox
 * (<run A dir>/.plans/) and nothing is written outside it.
 *
 * What to take away: plan mode is a guarantee about WHEN changes happen, and for a change you can
 * state in one sentence that guarantee buys nothing. Save it for tasks with many files, several
 * valid approaches or an architectural decision.
 *
 * Run from the app, or: npx tsx labs/arch-day12-plan-vs-direct.ts
 */
import { query, type CanUseTool, type PermissionMode } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

// Every run gets a clean, throwaway working directory (set by the Kōan runner).
const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
fs.mkdirSync(sandbox, { recursive: true });

const ORIGINAL = [
  "export interface Booking {",
  "  checkIn: string; // ISO date, e.g. 2026-12-20",
  "  checkOut: string; // ISO date",
  "  guests: number;",
  "}",
  "",
  "export function isValidBooking(b: Booking): boolean {",
  "  if (b.guests < 1) return false;",
  "  return true;",
  "}",
  "",
].join("\n");

const PLANS_DIR = ".plans"; // relative to each run's working directory

const PROMPT =
  "In src/booking.ts, make isValidBooking return false when checkOut is not later than checkIn. " +
  "It is a one-line conditional. Edit the file, then reply with one sentence.";

async function run(label: string, dir: string, mode: PermissionMode) {
  const cwd = path.join(sandbox, dir);
  fs.mkdirSync(path.join(cwd, "src"), { recursive: true });
  const file = path.join(cwd, "src/booking.ts");
  fs.writeFileSync(file, ORIGINAL);

  console.log(`── ${label}: permissionMode = "${mode}"`);
  let approvalRequests = 0;
  let answer = "";

  // The approval step. In plan mode, an edit made with Claude's file tools is sent here even if
  // an allow rule matches. We never approve: the plan has not been reviewed yet. (Writing the plan
  // file itself does not come here, and in practice the model rarely attempts a source edit.)
  // In acceptEdits mode the edit is approved before this callback is ever consulted.
  const canUseTool: CanUseTool = async (toolName, input) => {
    approvalRequests++;
    const target = typeof input.file_path === "string" ? ` → ${path.basename(input.file_path)}` : "";
    console.log(`  canUseTool: ${toolName}${target} asked for approval → denied${mode === "plan" ? " (plan not approved)" : ""}`);
    return { behavior: "deny", message: "Not approved yet. Do not edit. Describe your plan in two sentences and stop." };
  };

  try {
    for await (const message of query({
      prompt: PROMPT,
      options: {
        cwd,
        model: "claude-haiku-5-5",
        permissionMode: mode, // ← the ONLY difference between the two runs
        tools: ["Read", "Edit", "Write", "Glob", "Grep"], // no shell: this task needs none
        canUseTool,
        settings: { plansDirectory: PLANS_DIR }, // keep the plan file inside the sandbox (default: ~/.claude/plans/)
        settingSources: [], // don't load your personal ~/.claude settings into a lab — reproducibility
        maxTurns: 6,
        maxBudgetUsd: 0.15,
      },
    })) {
      if (message.type === "assistant") {
        for (const block of message.message.content) {
          if (block.type !== "tool_use") continue;
          const input = block.input as { file_path?: unknown };
          // Paths are printed relative to this run's working directory; "../" means outside it.
          const target = typeof input.file_path === "string" ? path.relative(cwd, input.file_path) : JSON.stringify(block.input).slice(0, 70);
          console.log(`  → tool_use ${block.name} ${target}`);
        }
      }
      if (message.type === "result") {
        if (message.subtype === "success") answer = message.result.trim();
        console.log(`  result: ${message.subtype} · turns ${message.num_turns} · est. cost $${message.total_cost_usd.toFixed(4)}`);
      }
    }
  } catch (error) {
    // A one-shot query() throws after yielding an error result (e.g. maxTurns was hit).
    console.log(`  query ended with an error: ${error instanceof Error ? error.message : String(error)}`);
  }

  // The measurement is made by this script, on disk. It does not rely on what the model says it did.
  const changed = fs.readFileSync(file, "utf8") !== ORIGINAL;
  console.log(`  final message: ${answer.replace(/\s+/g, " ").slice(0, 200)}`);
  const plansPath = path.join(cwd, PLANS_DIR);
  const plans = fs.existsSync(plansPath) ? fs.readdirSync(plansPath).filter((f) => f.endsWith(".md")) : [];
  console.log(`  approval requests: ${approvalRequests} · plan files in ${PLANS_DIR}/: ${plans.length} · src/booking.ts changed on disk? ${changed ? "YES" : "no"}\n`);
  return { changed, plans: plans.length, approvalRequests };
}

const a = await run("Run A (plan first)", "plan", "plan");
const b = await run("Run B (direct execution)", "direct", "acceptEdits");

console.log("Summary");
console.log(`  Run A · plan mode         → src/booking.ts changed: ${a.changed ? "yes" : "no"} · plan files written: ${a.plans} · edits sent for approval: ${a.approvalRequests}`);
console.log(`  Run B · direct execution  → src/booking.ts changed: ${b.changed ? "yes" : "no"} · plan files written: ${b.plans}`);
if (!a.changed && b.changed) {
  console.log(
    "\nRun A stopped at a plan for a change that fits in one sentence. That round trip is what plan\n" +
      "mode costs when the task did not need it.",
  );
} else {
  console.log("\nThis run did not show the usual contrast (A unchanged, B changed). Read the tool calls above, then run again.");
}
console.log("\nThe three tasks from the exam guide's Exercise 2:\n");
const TASKS: [string, string, string][] = [
  ["Single-file bug fix, clear stack trace", "direct execution", "scope is known; a plan would restate the stack trace"],
  ["Library migration across 45+ files", "plan mode, then execute", "explore usages first; a late surprise means rework"],
  ["New feature, several valid approaches", "plan mode", "the approach is a decision to review before any edit"],
];
for (const [task, pick, why] of TASKS) console.log(`  ${task.padEnd(40)} ${pick.padEnd(25)} ${why}`);
