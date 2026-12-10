/**
 * Architect Lab 05 · What a resumed session knows — and what it doesn't
 *
 * A session is a saved transcript: prompts, tool calls and tool results. Resuming it gives the
 * agent back everything it read — as it was when it read it. The files on disk may have moved on.
 *
 *   Step 1 · A new session reads service.config (request timeout = 30) and reports the value.
 *   Step 2 · This script edits the file: the timeout becomes 90. Nobody tells the agent.
 *   Run A  · RESUME the session and ask for the timeout again, without mentioning the edit.
 *            (A hook also denies Read in this run, so the outcome does not hinge on whether the
 *            model happens to re-read: you see exactly what the transcript holds.)
 *   Run B  · RESUME again, this time saying which file changed and asking to re-read only it.
 *   Run C  · FORK the session (resume + forkSession: true): a new session id that starts from a
 *            copy of the same history. The original session is left as it was.
 *
 * TypeScript spells the option forkSession; the Python SDK (and the exam guide) spell it
 * fork_session; the CLI flag is --fork-session, used together with --resume.
 *
 * Run from the app, or: npx tsx labs/arch-day05-resume-fork.ts
 */
import { query, type HookCallback, type Options, type PreToolUseHookInput } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
fs.mkdirSync(sandbox, { recursive: true });
const configPath = path.join(sandbox, "service.config");
const writeConfig = (timeout: number) =>
  fs.writeFileSync(configPath, `# payments-service\nrequest_timeout_seconds = ${timeout}\nretries = 2\n`);

// Options shared by every run. The session transcript is saved by the SDK automatically.
const base: Options = {
  cwd: sandbox,
  model: "claude-haiku-5-5",
  systemPrompt: "You are a terse codebase analyst. When asked for a value, reply with the value only.",
  tools: ["Read"], // the only built-in tool this agent has
  allowedTools: ["Read"],
  permissionMode: "dontAsk",
  settingSources: [],
  maxTurns: 4,
  maxBudgetUsd: 0.1,
};

async function run(label: string, prompt: string, extra: Partial<Options> = {}): Promise<{ sessionId?: string; answer: string }> {
  let sessionId: string | undefined;
  let answer = "(no result)";
  const reads: string[] = [];
  try {
    for await (const message of query({ prompt, options: { ...base, ...extra } })) {
      if (message.type === "assistant") {
        for (const block of message.message.content) if (block.type === "tool_use") reads.push(block.name);
      }
      if (message.type === "result") {
        sessionId = message.session_id; // present on every result, success or error
        answer = message.subtype === "success" ? message.result.trim() : `(${message.subtype})`;
      }
    }
  } catch (error) {
    // A one-shot query() throws after yielding an error result.
    if (answer === "(no result)") answer = `(error: ${error instanceof Error ? error.message : String(error)})`;
  }
  console.log(`${label}\n   session ${sessionId?.slice(0, 8) ?? "?"} · tool calls attempted: ${reads.length ? reads.join(", ") : "none"} · answer: ${answer.replace(/\s+/g, " ").slice(0, 120)}`);
  return { sessionId, answer };
}

// ── Step 1 · the original analysis ────────────────────────────────────────────────────────────
writeConfig(30);
const first = await run("Step 1 · new session reads the file", `Read ${configPath} and tell me request_timeout_seconds.`);
if (!first.sessionId) {
  console.log("No session id came back, so there is nothing to resume. Check the error above.");
  process.exit(0);
}

// ── Step 2 · the world changes behind the session's back ──────────────────────────────────────
writeConfig(90);
console.log(`\nStep 2 · this script edited service.config: request_timeout_seconds is now 90 on disk.\n`);

// ── Run A · resume, say nothing about the edit ────────────────────────────────────────────────
const denyRead: HookCallback = async (input) => {
  const pre = input as PreToolUseHookInput;
  return {
    hookSpecificOutput: {
      hookEventName: pre.hook_event_name,
      permissionDecision: "deny",
      permissionDecisionReason: "File access is off in this run. Answer from what you already analyzed in this session.",
    },
  };
};
const stale = await run("Run A · resume, not told about the edit", "What is request_timeout_seconds in service.config?", {
  resume: first.sessionId,
  hooks: { PreToolUse: [{ matcher: "Read", hooks: [denyRead] }] },
});

// ── Run B · resume, and say exactly what changed ──────────────────────────────────────────────
const informed = await run(
  "Run B · resume, told which file changed",
  `${configPath} was modified after you read it; request_timeout_seconds may be different now. Re-read only that file and give me the current value.`,
  { resume: first.sessionId },
);

// ── Run C · fork: a second line of work from the same history ─────────────────────────────────
const fork = await run("Run C · fork the session", "In one short sentence: which other setting in that file would you review next?", {
  resume: first.sessionId,
  forkSession: true,
});

console.log("\nSummary");
console.log(`   on disk now: 90 · run A answered: ${stale.answer.match(/\d+/)?.[0] ?? stale.answer} · run B answered: ${informed.answer.match(/\d+/)?.[0] ?? informed.answer}`);
console.log(`   run A and run B continued session ${first.sessionId.slice(0, 8)}: ${stale.sessionId === first.sessionId && informed.sessionId === first.sessionId}`);
console.log(`   run C got its own session id (${fork.sessionId?.slice(0, 8) ?? "?"}): ${Boolean(fork.sessionId) && fork.sessionId !== first.sessionId}`);
console.log("\nA resumed session is as current as its last tool result. Tell it what changed, or — when most of what it read is out of date — start a new session from a summary instead.");
