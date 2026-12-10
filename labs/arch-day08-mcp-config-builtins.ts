/**
 * Architect lab 08 · A committed .mcp.json, and the right built-in tool for each job
 *
 * Task statements 2.4 and 2.5. No model call and no API key: this lab is a deterministic
 * simulation. Glob, Grep, Read, Write and Edit below are small stand-ins that follow the
 * documented rules of Claude Code's built-in tools, so you can watch the rules decide.
 *
 * It writes a tiny project into the sandbox and then works through three contrasts:
 *
 *   1. .mcp.json  The file a team COMMITS holds ${GITHUB_TOKEN}, not a token. Each developer's
 *                 environment fills it in when the server starts (${VAR} and ${VAR:-default}).
 *   2. Glob/Grep  Glob matches file PATHS; Grep searches file CONTENTS. Then: a single Grep for a
 *                 function name misses the callers that go through a wrapper module. List the
 *                 wrapper's exported names first, then Grep for each one.
 *   3. Edit       Edit replaces a piece of text that must match exactly ONCE. When the anchor
 *                 text is not unique it fails and changes nothing. The fallback: Read the full
 *                 file, then Write it back with the one change.
 *
 * Run from the app, or: npx tsx labs/arch-day08-mcp-config-builtins.ts
 */
import fs from "node:fs";
import path from "node:path";

// Every run gets a clean, throwaway working directory (set by the Kōan runner).
const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
fs.mkdirSync(sandbox, { recursive: true });

function put(relPath: string, content: string) {
  const file = path.join(sandbox, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

// ── The project ──────────────────────────────────────────────────────────────────────────────
// Project scope: .mcp.json at the project root, committed, shared by everyone who clones.
// (A personal or experimental server would go in the user-level ~/.claude.json instead.)
put(
  ".mcp.json",
  JSON.stringify(
    {
      mcpServers: {
        github: {
          type: "http",
          url: "https://mcp.example.com/github",
          headers: { Authorization: "Bearer ${GITHUB_TOKEN}" },
        },
        tracker: {
          type: "http",
          url: "${TRACKER_URL:-https://tracker.example.com}/mcp",
          headers: { Authorization: "Bearer ${TRACKER_TOKEN}" },
        },
      },
    },
    null,
    2,
  ) + "\n",
);
put("src/billing/refunds.ts", "export function processRefund(orderId: string, amount: number) {\n  return { orderId, amount, status: 'queued' };\n}\n");
// A wrapper module: it re-exports processRefund under ANOTHER name.
put("src/billing/index.ts", "export { processRefund as issueRefund } from './refunds';\n");
put("src/api/admin.ts", "import { processRefund } from '../billing/refunds';\n\nexport const adminRefund = (id: string) => processRefund(id, 50);\n");
put("src/api/orders.ts", "import { issueRefund } from '../billing';\n\nexport const refundOrder = (id: string, amount: number) => issueRefund(id, amount);\n");
put("src/api/orders.test.tsx", "test('refundOrder queues a refund', () => {});\n");
put("src/ui/Button.tsx", "export const Button = () => null;\n");
put("src/ui/Button.test.tsx", "test('Button renders', () => {});\n");
put(
  "config/services.ts",
  [
    "export const services = {",
    "  catalog: {",
    "    retries: 3,",
    "  },",
    "  billing: {",
    "    retries: 3,",
    "  },",
    "  shipping: {",
    "    retries: 3,",
    "  },",
    "};",
    "",
  ].join("\n"),
);

// ── Stand-ins for the built-in tools ─────────────────────────────────────────────────────────
function allFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(path.join(sandbox, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, entry.name);
      if (entry.isDirectory()) walk(rel);
      else out.push(rel);
    }
  };
  walk("");
  return out.sort();
}

/** Glob: match file PATHS against a pattern. It never opens a file. */
function Glob(pattern: string): string[] {
  const source = pattern
    .replace(/[.+^$()|[\]{}\\]/g, "\\$&")
    .replace(/\*\*\//g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\u0000/g, "(?:.*/)?");
  const re = new RegExp(`^${source}$`);
  return allFiles().filter((f) => re.test(f));
}

/** Grep: search file CONTENTS for a literal text. Returns file:line for every hit. */
function Grep(text: string): string[] {
  const hits: string[] = [];
  for (const f of allFiles()) {
    Read(f).split("\n").forEach((line, i) => {
      if (line.includes(text)) hits.push(`${f}:${i + 1}`);
    });
  }
  return hits;
}

/** Read: load a full file. */
function Read(relPath: string): string {
  return fs.readFileSync(path.join(sandbox, relPath), "utf8");
}

/** Write: create or overwrite a full file. */
function Write(relPath: string, content: string): void {
  fs.writeFileSync(path.join(sandbox, relPath), content);
}

/** Edit: replace old_string with new_string. old_string must appear EXACTLY once. */
function Edit(relPath: string, oldString: string, newString: string): { ok: boolean; message: string } {
  const content = Read(relPath);
  const matches = content.split(oldString).length - 1;
  if (matches === 0) return { ok: false, message: "old_string was not found in the file" };
  if (matches > 1) return { ok: false, message: `old_string is not unique: ${matches} matches. Nothing was changed.` };
  Write(relPath, content.replace(oldString, newString));
  return { ok: true, message: "1 replacement made" };
}

// ═════════ Part 1 · .mcp.json: the repo holds a reference, each machine holds the secret ══════
console.log("PART 1 · .mcp.json with environment variable expansion\n");

/** ${VAR} → the variable's value. ${VAR:-default} → the value, or the default when VAR is unset. */
function expand(text: string, env: Record<string, string>): { value: string; missing: string[] } {
  const missing: string[] = [];
  const value = text.replace(/\$\{([A-Z0-9_]+)(?::-([^}]*))?\}/g, (whole, name: string, fallback?: string) => {
    if (name in env) return env[name];
    if (fallback !== undefined) return fallback;
    missing.push(name); // unset and no default: the text stays as written, with a warning
    return whole;
  });
  return { value, missing };
}

const committed = Read(".mcp.json");
console.log("  committed to the repo (what every teammate clones):");
for (const line of committed.split("\n").filter((l) => l.includes("${"))) console.log(`   ${line.trim()}`);
console.log(`  contains a real token? ${/ghp_|trk_/.test(committed) ? "YES" : "no — only ${…} references"}\n`);

const machines: Record<string, Record<string, string>> = {
  "developer A": { GITHUB_TOKEN: "ghp_AAAA1111", TRACKER_TOKEN: "trk_AAAA", TRACKER_URL: "https://tracker.staging.example.com" },
  "developer B": { GITHUB_TOKEN: "ghp_BBBB2222" }, // no TRACKER_URL, no TRACKER_TOKEN
};
for (const [who, env] of Object.entries(machines)) {
  const { value, missing } = expand(committed, env);
  const cfg = JSON.parse(value) as { mcpServers: Record<string, { url: string; headers: { Authorization: string } }> };
  console.log(`  ${who} starts Claude Code:`);
  for (const [name, server] of Object.entries(cfg.mcpServers)) {
    const auth = server.headers.Authorization.replace(/(ghp_|trk_)\w+/, "$1••••");
    console.log(`    ${name.padEnd(8)} ${server.url.padEnd(44)} ${auth}`);
  }
  if (missing.length) console.log(`    ⚠ missing variable: ${missing.join(", ")} (no default, so the text is left as written)`);
}
console.log("\n  Same committed file, different tokens per machine. ${VAR:-default} filled in developer B's URL.\n");

// ═════════ Part 2 · Glob for paths, Grep for contents, and tracing through a wrapper ══════════
console.log("PART 2 · Glob vs Grep\n");
console.log(`  Glob("**/*.test.tsx")   → ${Glob("**/*.test.tsx").join(", ")}`);
console.log(`  Grep("test.tsx")        → ${Grep("test.tsx").join(", ") || "(nothing: no file CONTAINS that text)"}`);
console.log(`  Glob("processRefund")   → ${Glob("processRefund").join(", ") || "(nothing: no file is NAMED that)"}`);

const naive = Grep("processRefund(");
console.log(`\n  Who calls processRefund?  A) one Grep for the name`);
console.log(`    Grep("processRefund(")  → ${naive.join(", ")}`);

// B) wrapper-aware: first list every name the wrapper module exports, then Grep for each.
const wrapper = Read("src/billing/index.ts");
const exportedNames = [...wrapper.matchAll(/(\w+)\s+as\s+(\w+)/g)].map((m) => m[2]);
console.log(`  B) the wrapper src/billing/index.ts re-exports it as: ${exportedNames.join(", ")}`);
const viaWrapper = exportedNames.flatMap((name) => Grep(`${name}(`));
console.log(`    Grep("${exportedNames[0]}(")    → ${viaWrapper.join(", ")}`);
const callerFiles = (hits: string[]) => new Set(hits.map((h) => h.split(":")[0]).filter((f) => !f.endsWith("refunds.ts")));
console.log(`  caller files found: A = ${callerFiles(naive).size}, B = ${callerFiles([...naive, ...viaWrapper]).size}\n`);

// ═════════ Part 3 · Edit needs a unique match; Read + Write is the fallback ═══════════════════
console.log("PART 3 · change the billing service to retries: 5\n");
const attempt = Edit("config/services.ts", "retries: 3,", "retries: 5,");
console.log(`  A) Edit(old_string: "retries: 3,")  → ${attempt.ok ? "ok" : "FAILED"}: ${attempt.message}`);
console.log(`     file still has ${Read("config/services.ts").split("retries: 3,").length - 1} × "retries: 3,"`);

// B) The fallback: Read the full file, change exactly the billing block, Write the full file.
const lines = Read("config/services.ts").split("\n");
const billingStart = lines.findIndex((l) => l.includes("billing: {"));
const target = lines.findIndex((l, i) => i > billingStart && l.includes("retries: 3,"));
lines[target] = lines[target].replace("retries: 3,", "retries: 5,");
Write("config/services.ts", lines.join("\n"));
console.log("  B) Read the full file → change the billing block → Write the full file");
for (const line of Read("config/services.ts").split("\n")) {
  if (/catalog|billing|shipping|retries/.test(line)) console.log(`     ${line}`);
}
console.log("\nTakeaway: Glob finds files by path, Grep finds text inside them, Edit needs a unique anchor,");
console.log("and when Edit can't get one, Read + Write changes the file reliably.");
