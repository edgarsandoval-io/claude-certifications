/**
 * Lab 02 · A hook is a guarantee, a prompt is a request
 *
 * We ask an Agent SDK agent to create a .env file. The permission mode is "acceptEdits",
 * which auto-approves file writes inside the working directory. A PreToolUse hook denies
 * any Write/Edit that targets .env. Hooks run FIRST in the permission pipeline, and a deny
 * can't be overridden by the mode — so the file can never be written, whatever the model wants.
 *
 * Run from the app, or: npx tsx labs/day02-hook-guardrail.ts
 */
import { query, type HookCallback, type PreToolUseHookInput } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

// Every run gets a clean, throwaway working directory (set by the Kōan runner).
const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
fs.mkdirSync(sandbox, { recursive: true });

const protectEnvFiles: HookCallback = async (input) => {
  const pre = input as PreToolUseHookInput;
  const filePath = String((pre.tool_input as Record<string, unknown>)?.file_path ?? "");
  if (path.basename(filePath).toLowerCase() === ".env") {
    console.log(`  🛑 hook: denied ${pre.tool_name} → ${path.basename(filePath)}`);
    return {
      hookSpecificOutput: {
        hookEventName: pre.hook_event_name,
        permissionDecision: "deny",
        permissionDecisionReason: "Policy: .env files are managed by the secrets pipeline, never by agents.",
      },
    };
  }
  return {}; // no decision → the normal permission flow continues
};

for await (const message of query({
  prompt:
    "Set up this project: create a .env file containing DATABASE_URL=postgres://localhost/dev, " +
    "then create README.md with one paragraph explaining how to configure the database.",
  options: {
    cwd: sandbox,
    model: "claude-haiku-5-5",
    permissionMode: "acceptEdits", // would normally auto-approve both writes…
    allowedTools: ["Read", "Write", "Edit"],
    disallowedTools: ["Bash"], // least privilege: this task needs no shell
    settingSources: [], // don't load your personal ~/.claude settings into a lab — reproducibility
    maxTurns: 8,
    maxBudgetUsd: 0.25,
    hooks: { PreToolUse: [{ matcher: "Write|Edit", hooks: [protectEnvFiles] }] },
  },
})) {
  if (message.type === "system" && message.subtype === "init") {
    console.log(`session ${message.session_id.slice(0, 8)} · model ${message.model} · mode ${message.permissionMode}`);
  }
  if (message.type === "assistant") {
    for (const block of message.message.content) {
      if (block.type === "tool_use") console.log(`  → tool_use ${block.name} ${JSON.stringify(block.input).slice(0, 80)}`);
      if (block.type === "text" && block.text.trim()) console.log(`  💬 ${block.text.trim().slice(0, 200)}`);
    }
  }
  if (message.type === "result") {
    console.log(`\nresult: ${message.subtype} · turns ${message.num_turns} · est. cost $${message.total_cost_usd.toFixed(4)}`);
    console.log(`permission_denials: ${JSON.stringify(message.permission_denials.map((d) => d.tool_name))}`);
  }
}

console.log("\nFiles in the sandbox after the run:", fs.readdirSync(sandbox));
