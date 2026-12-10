/// <reference types="node" />
/**
 * Architect lab 10 · Why didn't the new teammate get the rule?
 *
 * A CLAUDE.md reaches whoever its LOCATION reaches:
 *   user-level       ~/.claude/CLAUDE.md               → only you, every project (never in git)
 *   project-level    <repo>/CLAUDE.md, .claude/rules/  → everyone who clones the repo
 *   directory-level  <repo>/<subdir>/CLAUDE.md         → work inside that directory
 *
 * This lab makes NO API call. It writes real config files into the sandbox (a team repo plus two
 * simulated home directories) and applies Claude Code's documented loading rules to print a
 * /memory-style list for each developer:
 *   - the user-level file of the person running the session
 *   - CLAUDE.md files from the repo root down to the directory the session starts in
 *   - .claude/rules/*.md files without `paths` frontmatter
 *   - every file pulled in with @import (relative to the importing file, at most 4 hops deep)
 *   - a subdirectory's CLAUDE.md only once the session works on a file in that subdirectory
 *
 * Setup A = the fault (team rule in one person's home, one monolithic project file).
 * Setup B = the fix   (rule at project level, topics split into .claude/rules/, selective @import).
 *
 * Run from the app, or: npx tsx labs/arch-day10-memory-levels.ts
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

const COMMIT_RULE = "- Commit messages follow Conventional Commits (feat:, fix:, chore:).";

// ── Setup A: the fault ──────────────────────────────────────────────────────────────────────
// The tech lead wrote the team's commit rule into HIS user-level file. It works on his machine.
write("setup-a/home-lead/.claude/CLAUDE.md", ["# My instructions", COMMIT_RULE, "- Explain changes step by step."]);
fs.mkdirSync(path.join(sandbox, "setup-a/home-new/.claude"), { recursive: true }); // the new teammate: an empty home
// One monolithic project file: every topic for every area, in one place.
write("setup-a/repo/CLAUDE.md", [
  "# Project instructions",
  "## Build",
  "- Use pnpm, never npm.",
  "## Testing",
  "- One behavior per test. Use the shared fixtures in tests/fixtures/.",
  "## API conventions",
  "- Handlers return the { data, error } envelope.",
  "## Deployment",
  "- Never deploy on Fridays.",
]);

// ── Setup B: the fix ────────────────────────────────────────────────────────────────────────
// The lead keeps only his personal preference at user level.
write("setup-b/home-lead/.claude/CLAUDE.md", ["# My instructions", "- Explain changes step by step."]);
fs.mkdirSync(path.join(sandbox, "setup-b/home-new/.claude"), { recursive: true });
// Project level: a short root file + one topic per rule file. All committed, all shared.
write("setup-b/repo/CLAUDE.md", ["# Project instructions", "- Use pnpm, never npm."]);
write("setup-b/repo/.claude/rules/git.md", ["# Git", COMMIT_RULE]);
write("setup-b/repo/.claude/rules/testing.md", ["# Testing", "- One behavior per test. Use the shared fixtures in tests/fixtures/."]);
write("setup-b/repo/.claude/rules/api-conventions.md", ["# API conventions", "- Handlers return the { data, error } envelope."]);
write("setup-b/repo/.claude/rules/deployment.md", ["# Deployment", "- Never deploy on Fridays."]);
// Shared standards, single-sourced. Each package imports only what its maintainers pick.
write("setup-b/repo/standards/api.md", ["# API standard", "- Version every public endpoint."]);
write("setup-b/repo/standards/pci.md", ["# PCI standard", "- Never log a card number."]);
write("setup-b/repo/standards/react.md", ["# React standard", "- Function components with hooks."]);
// Directory level: the payments maintainers chose two of the three standards.
write("setup-b/repo/packages/payments/CLAUDE.md", ["# Payments package", "@../../standards/api.md", "@../../standards/pci.md"]);
write("setup-b/repo/packages/payments/src/charge.ts", ["export const charge = () => 0;"]);

// ── The loading rules, as documented ────────────────────────────────────────────────────────
type Loaded = { file: string; level: string };

/** Lines that are exactly `@some/path` are imports, resolved relative to the importing file. */
function withImports(file: string, level: string, root: string, hops = 0): Loaded[] {
  if (!fs.existsSync(file)) return [];
  const out: Loaded[] = [{ file: path.relative(root, file), level }];
  if (hops >= 4) return out; // imports nest at most four hops deep
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.trim().match(/^@(\S+)$/);
    if (m) out.push(...withImports(path.resolve(path.dirname(file), m[1]), `imported by ${path.basename(path.dirname(file))}/CLAUDE.md`, root, hops + 1));
  }
  return out;
}

const hasPathsFrontmatter = (file: string) => /^---\n[\s\S]*?\bpaths:/.test(fs.readFileSync(file, "utf8"));

/** What a session started in `startDir` has at launch. */
function atLaunch(setup: string, home: string, startDir = "."): Loaded[] {
  const root = path.join(sandbox, setup);
  const repo = path.join(root, "repo");
  const loaded: Loaded[] = [];
  // 1) user level: the home directory of the person running the session
  loaded.push(...withImports(path.join(root, home, ".claude/CLAUDE.md"), "user-level", root));
  // 2) project level: every CLAUDE.md from the repo root down to the start directory
  //    (the real tool walks up from the start directory to the filesystem root)
  const parts = path.normalize(startDir).split(path.sep).filter((p) => p && p !== ".");
  for (let i = 0; i <= parts.length; i++) {
    const dir = path.join(repo, ...parts.slice(0, i));
    loaded.push(...withImports(path.join(dir, "CLAUDE.md"), i === 0 ? "project-level" : "directory-level", root));
  }
  // 3) rule files without `paths` load at launch, like the project CLAUDE.md
  const rulesDir = path.join(repo, ".claude/rules");
  if (fs.existsSync(rulesDir)) {
    for (const name of fs.readdirSync(rulesDir).sort()) {
      const file = path.join(rulesDir, name);
      if (name.endsWith(".md") && !hasPathsFrontmatter(file)) loaded.push({ file: path.relative(root, file), level: "project-level rule" });
    }
  }
  return loaded;
}

/** A subdirectory's CLAUDE.md joins the session when Claude reads or edits a file below it. */
function onDemand(setup: string, touched: string): Loaded[] {
  const root = path.join(sandbox, setup);
  const repo = path.join(root, "repo");
  const loaded: Loaded[] = [];
  const parts = path.dirname(touched).split(path.sep);
  for (let i = 1; i <= parts.length; i++) {
    loaded.push(...withImports(path.join(repo, ...parts.slice(0, i), "CLAUDE.md"), "directory-level, on demand", root));
  }
  return loaded;
}

function show(title: string, setup: string, files: Loaded[]) {
  console.log(`\n  ${title}`);
  for (const f of files) console.log(`    ${f.file.padEnd(46)} ${f.level}`);
  const text = files.map((f) => fs.readFileSync(path.join(sandbox, setup, f.file), "utf8")).join("\n");
  const has = text.includes("Conventional Commits");
  console.log(`    → ${files.length} file(s) · commit convention in context? ${has ? "YES" : "NO"}`);
  return has;
}

console.log("Setup A · the commit rule lives in the tech lead's ~/.claude/CLAUDE.md");
const aLead = show("Tech lead, session at the repo root", "setup-a", atLaunch("setup-a", "home-lead"));
const aNew = show("New teammate, fresh clone, session at the repo root", "setup-a", atLaunch("setup-a", "home-new"));

console.log("\nSetup B · rule moved to project level, monolith split into .claude/rules/");
const bLead = show("Tech lead, session at the repo root", "setup-b", atLaunch("setup-b", "home-lead"));
const bNew = show("New teammate, fresh clone, session at the repo root", "setup-b", atLaunch("setup-b", "home-new"));

const payments = [...atLaunch("setup-b", "home-new"), ...onDemand("setup-b", "packages/payments/src/charge.ts")];
show("New teammate, after Claude edits packages/payments/src/charge.ts", "setup-b", payments);
const names = payments.map((f) => path.basename(f.file));
console.log(`    → payments standards in context: api.md ${names.includes("api.md") ? "yes" : "no"} · pci.md ${names.includes("pci.md") ? "yes" : "no"} · react.md ${names.includes("react.md") ? "yes" : "no"}`);

console.log("\nSummary · who has the commit convention?");
console.log(`  Setup A → tech lead: ${aLead ? "yes" : "no"} · new teammate: ${aNew ? "yes" : "no"}`);
console.log(`  Setup B → tech lead: ${bLead ? "yes" : "no"} · new teammate: ${bNew ? "yes" : "no"}`);
console.log(
  "\nNothing about the rule's wording changed between A and B. Only its location did.\n" +
    "A file in one person's home directory is not in the clone. Diagnose with /memory, then move\n" +
    `the instruction to the level whose audience needs it. Files are in: ${sandbox}`,
);
