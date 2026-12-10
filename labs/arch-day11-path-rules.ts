/// <reference types="node" />
/**
 * Architect lab 11 · One glob or six copies?
 *
 * Test files live next to the code they test, in every directory. Where should the testing
 * conventions go so that Claude Code has them for every test file, and only for test files?
 *
 *   Design A  a directory-level CLAUDE.md in src/components/      (bound to that one folder)
 *   Design B  .claude/rules/testing.md with  paths: ["**\/*.test.*"]  (follows the file type)
 *
 * This lab makes NO API call. It writes both designs into the sandbox as real config files, then
 * replays six edits and applies the documented loading rules to each one:
 *   - the project CLAUDE.md is always in context
 *   - a subdirectory's CLAUDE.md loads when Claude works on a file in that directory
 *   - a rule file with `paths` frontmatter loads only when the edited file matches one of its globs
 *
 * Design B is also the layout the exam guide's Exercise 2 asks for, so the lab adds the other two
 * pieces of that exercise: a project skill (context: fork, allowed-tools, argument-hint) and an
 * .mcp.json whose credential comes from an environment variable.
 *
 * Run from the app, or: npx tsx labs/arch-day11-path-rules.ts
 */
import fs from "node:fs";
import path from "node:path";

// Every run gets a clean, throwaway working directory (set by the Kōan runner).
const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
fs.mkdirSync(sandbox, { recursive: true });

function write(relPath: string, lines: string[]) {
  const file = path.join(sandbox, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join("\n") + "\n");
}

const TESTING = ["# Testing conventions", "- One behavior per test.", "- Use the shared fixtures in tests/fixtures/.", "- Name tests `it(\"does X when Y\")`."];
const API = ["# API conventions", "- Handlers return the { data, error } envelope.", "- Validate input before any database call.", "- Never leak a stack trace to the client."];
const PROJECT = ["# Project instructions", "- Use pnpm, never npm.", "- TypeScript strict mode. No `any`."];

// The six files Claude will "edit": a source file and its test, side by side, in three directories.
const EDITS = [
  "src/components/Button.tsx",
  "src/components/Button.test.tsx",
  "src/api/orders.ts",
  "src/api/orders.test.ts",
  "src/db/user.ts",
  "src/db/user.test.ts",
];

for (const design of ["design-a", "design-b"]) {
  for (const file of EDITS) write(`${design}/${file}`, ["export {};"]);
  write(`${design}/CLAUDE.md`, PROJECT); // universal standards: always loaded, in both designs
  write(`${design}/.claude/rules/api.md`, ["---", 'paths: ["src/api/**/*"]', "---", ...API]); // conditional, in both designs
}
// Design A: the testing conventions are bound to ONE directory.
write("design-a/src/components/CLAUDE.md", TESTING);
// Design B: the testing conventions follow the file TYPE.
write("design-b/.claude/rules/testing.md", ["---", 'paths: ["**/*.test.*"]', "---", ...TESTING]);

// The rest of Exercise 2, in design B (the layout you would commit):
write("design-b/.claude/skills/explore-module/SKILL.md", [
  "---",
  "name: explore-module",
  "description: Maps one module of the codebase (entry points, dependencies, tests). Use before changing unfamiliar code.",
  "context: fork",
  "allowed-tools: Read Grep Glob",
  "argument-hint: [directory]",
  "---",
  "",
  "Explore $ARGUMENTS and report: entry points, what it imports, what imports it, and where its tests are.",
  "Return at most 15 lines.",
]);
write("design-b/.mcp.json", [
  JSON.stringify(
    {
      mcpServers: {
        tracker: {
          type: "http",
          url: "${TRACKER_MCP_URL:-https://mcp.example.com/mcp}",
          headers: { Authorization: "Bearer ${TRACKER_API_KEY}" },
        },
      },
    },
    null,
    2,
  ),
]);

// ── Loading rules ───────────────────────────────────────────────────────────────────────────

/** A small glob matcher: `**` crosses directories, `*` stays inside one path segment. */
function globToRegExp(glob: string): RegExp {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    if (glob.startsWith("**/", i)) { re += "(?:.*/)?"; i += 2; }
    else if (glob.startsWith("**", i)) { re += ".*"; i += 1; }
    else if (glob[i] === "*") re += "[^/]*";
    else re += glob[i].replace(/[.+^${}()|[\]\\?]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** Reads `paths: ["a", "b"]` from a rule file's frontmatter. No frontmatter → the rule is unconditional. */
function parseRule(file: string): { globs: string[] | null; body: string[] } {
  const text = fs.readFileSync(file, "utf8");
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return { globs: null, body: text.split("\n") };
  const line = m[1].split("\n").find((l) => l.startsWith("paths:"));
  return { globs: line ? (JSON.parse(line.slice("paths:".length)) as string[]) : null, body: m[2].split("\n") };
}

const countLines = (lines: string[]) => lines.filter((l) => l.trim()).length;

/** Which instruction files are in context when Claude edits `edited`, and how many lines they add. */
function inContext(design: string, edited: string) {
  const root = path.join(sandbox, design);
  const loaded: { name: string; lines: number }[] = [];
  // 1) project CLAUDE.md: always
  loaded.push({ name: "CLAUDE.md", lines: countLines(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8").split("\n")) });
  // 2) directory-level CLAUDE.md files between the root and the edited file's directory
  const parts = path.dirname(edited).split("/");
  for (let i = 1; i <= parts.length; i++) {
    const rel = path.join(...parts.slice(0, i), "CLAUDE.md");
    const file = path.join(root, rel);
    if (fs.existsSync(file)) loaded.push({ name: rel, lines: countLines(fs.readFileSync(file, "utf8").split("\n")) });
  }
  // 3) rule files: unconditional ones always, path-scoped ones only when a glob matches
  const rulesDir = path.join(root, ".claude/rules");
  for (const name of fs.readdirSync(rulesDir).sort()) {
    const rule = parseRule(path.join(rulesDir, name));
    if (rule.globs === null || rule.globs.some((g) => globToRegExp(g).test(edited))) {
      loaded.push({ name: `.claude/rules/${name}`, lines: countLines(rule.body) });
    }
  }
  return loaded;
}

const isTest = (f: string) => /\.test\.[a-z]+$/.test(f);

function replay(design: string, title: string) {
  console.log(`\n${title}`);
  console.log(`  ${"Claude edits".padEnd(34)}${"testing conventions".padEnd(22)}${"API rule".padEnd(10)}lines in context`);
  let covered = 0;
  let noise = 0;
  for (const edited of EDITS) {
    const loaded = inContext(design, edited);
    const hasTesting = loaded.some((l) => l.name.endsWith("testing.md") || l.name === "src/components/CLAUDE.md");
    const hasApi = loaded.some((l) => l.name.endsWith("api.md"));
    let verdict = "–";
    if (hasTesting && isTest(edited)) { verdict = "loaded"; covered++; }
    else if (hasTesting) { verdict = "loaded, not needed"; noise++; }
    else if (isTest(edited)) verdict = "MISSING";
    const total = loaded.reduce((n, l) => n + l.lines, 0);
    console.log(`  ${edited.padEnd(34)}${verdict.padEnd(22)}${(hasApi ? "loaded" : "–").padEnd(10)}${total}`);
  }
  console.log(`  → test files with the conventions: ${covered} of 3 · source files carrying them without need: ${noise} of 3`);
  return { covered, noise };
}

const a = replay("design-a", "Design A · testing conventions in src/components/CLAUDE.md (directory-level)");
const b = replay("design-b", 'Design B · testing conventions in .claude/rules/testing.md, paths: ["**/*.test.*"]');

console.log("\nSummary");
console.log(`  Design A (directory CLAUDE.md) → ${a.covered}/3 test files covered, ${a.noise} source file(s) with unneeded conventions`);
console.log(`  Design B (glob rule)           → ${b.covered}/3 test files covered, ${b.noise} source file(s) with unneeded conventions`);
console.log("  To match B with directory files you would need a copy in all three directories, and each copy");
console.log("  would still load for the source files beside the tests.");

// ── The rest of Exercise 2 ──────────────────────────────────────────────────────────────────
console.log("\nThe project skill (design-b/.claude/skills/explore-module/SKILL.md)");
console.log("  context: fork                 → runs in an isolated subagent context; only a summary returns");
console.log("  allowed-tools: Read Grep Glob → the guide's use: restrict the skill to these tools (no edits, no shell)");
console.log("  argument-hint: [directory]    → shown at invocation, so nobody runs it without a target");

/** ${VAR} and ${VAR:-default}, as supported in .mcp.json. */
function expand(value: string, env: Record<string, string | undefined>): string {
  return value.replace(/\$\{([A-Z0-9_]+)(?::-([^}]*))?\}/g, (whole, name: string, fallback?: string) => env[name] ?? fallback ?? whole);
}
// A made-up value standing in for the developer's own shell environment. Nothing real is read.
const fakeEnv = { TRACKER_API_KEY: "key-from-your-shell" };
const committed = fs.readFileSync(path.join(sandbox, "design-b/.mcp.json"), "utf8");
const server = (JSON.parse(committed) as { mcpServers: { tracker: { url: string; headers: { Authorization: string } } } }).mcpServers.tracker;
console.log("\nThe shared MCP server (design-b/.mcp.json, committed)");
console.log(`  as committed  url: ${server.url}`);
console.log(`                Authorization: ${server.headers.Authorization}`);
console.log(`  at runtime    url: ${expand(server.url, fakeEnv)}`);
console.log(`                Authorization: ${expand(server.headers.Authorization, fakeEnv)}`);
console.log("  The token never enters the repository: each developer's environment supplies it.");
console.log(`\nFiles are in: ${sandbox}`);
