/**
 * Lab 08 · Which instructions actually load?
 *
 * Claude Code's customizations are just files: CLAUDE.md, .claude/skills/<name>/SKILL.md,
 * .claude/agents/<name>.md. Whether a session sees them depends on which *setting sources*
 * it loads. In the Agent SDK that's the `settingSources` option:
 *   []                       → isolation mode: none of your filesystem settings
 *   ["project"]              → project CLAUDE.md + .claude/rules, project skills, agents, settings.json
 *   ["user","project","local"] → what you get when you omit the option (same as the CLI)
 *
 * We write a tiny project into the sandbox, then ask the SAME question twice:
 * run A with settingSources: [] and run B with settingSources: ["project"].
 *
 * Run from the app, or: npx tsx labs/day08-setting-sources.ts
 */
import { query, type SettingSource } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

// Every run gets a clean, throwaway working directory (set by the Kōan runner).
const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
fs.mkdirSync(sandbox, { recursive: true });

function write(relPath: string, content: string) {
  const file = path.join(sandbox, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`  wrote ${relPath}`);
}

console.log("Setting up a tiny project in the sandbox:");

// 1) Always-on guidance. The project CLAUDE.md is concatenated into context at session start —
//    but only if the "project" source is loaded.
write(
  "CLAUDE.md",
  [
    "# Project conventions",
    "",
    "- Every function name in this project starts with the prefix `kz_` (for example `kz_parseDate`). No exceptions.",
    "",
  ].join("\n"),
);

// 2) A skill. Only its name + description sit in context; the body loads when invoked
//    (progressive disclosure). The description says WHAT it does and WHEN to use it.
write(
  ".claude/skills/release-notes/SKILL.md",
  [
    "---",
    "name: release-notes",
    "description: Drafts release notes from merged pull requests. Use when the user asks for release notes or a changelog entry.",
    "---",
    "",
    "# Release notes",
    "",
    "1. List the PRs merged since the last tag.",
    "2. Group them under Features, Fixes and Internal.",
    "3. One line per PR, user-facing language, link the PR number.",
    "",
  ].join("\n"),
);

// 3) A subagent. Frontmatter name + description are required; the body is its system prompt.
//    It would run in its own context window and return only a summary.
write(
  ".claude/agents/kz-reviewer.md",
  [
    "---",
    "name: kz-reviewer",
    "description: Reviews changed code for violations of the kz_ naming convention. Use after code changes.",
    "tools: Read, Grep, Glob",
    "model: haiku",
    "---",
    "",
    "You are a strict reviewer. Report every function whose name does not start with kz_.",
    "",
  ].join("\n"),
);

console.log(
  "\nNote: the \"project\" source also reads CLAUDE.md files in PARENT directories of the sandbox —\n" +
    "if you keep one above this folder, it will load in run B too.\n",
);

const PROMPT = "Write a one-line JavaScript function that adds two numbers. Reply with only the code, no explanation.";

async function run(label: string, settingSources: SettingSource[]) {
  console.log(`── ${label}: settingSources = ${JSON.stringify(settingSources)}`);
  let answer = "";

  try {
    for await (const message of query({
      prompt: PROMPT,
      options: {
        cwd: sandbox,
        model: "claude-haiku-5-5",
        settingSources, // ← the ONLY difference between the two runs
        // A tiny toolset keeps the run cheap: this lab is about what enters the context, not actions.
        // "Skill" and "Agent" are kept so skills and subagents can be listed.
        tools: ["Skill", "Agent"],
        permissionMode: "dontAsk", // nothing should need approval; if it would, deny instead of waiting
        maxTurns: 3,
        maxBudgetUsd: 0.1,
      },
    })) {
      if (message.type === "system" && message.subtype === "init") {
        // The init message is the session's inventory: what was discovered and loaded.
        const ourSkill = message.skills.includes("release-notes");
        const ourAgent = (message.agents ?? []).includes("kz-reviewer");
        console.log(`  init · skills listed: ${message.skills.length} · agents listed: ${(message.agents ?? []).length}`);
        console.log(`  init · our skill "release-notes": ${ourSkill ? "LOADED" : "absent"} · our agent "kz-reviewer": ${ourAgent ? "LOADED" : "absent"}`);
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

  console.log(`  answer: ${answer.replace(/\s+/g, " ").slice(0, 160)}`);
  const followsRule = /\bkz_\w+/.test(answer);
  console.log(`  follows the CLAUDE.md convention (kz_ prefix)? ${followsRule ? "YES" : "no"}\n`);
  return followsRule;
}

const a = await run("Run A", []);
const b = await run("Run B", ["project"]);

console.log("Summary");
console.log(`  Run A (settingSources: [])          → kz_ prefix: ${a ? "yes" : "no"}`);
console.log(`  Run B (settingSources: ["project"]) → kz_ prefix: ${b ? "yes" : "no"}`);
console.log(
  "\nSame files on disk, same prompt. A file Claude Code never loads is a file Claude never read.\n" +
    "And remember: even when loaded, CLAUDE.md is guidance — if a rule MUST hold, enforce it with a hook.",
);
