/**
 * Kōan local server — two jobs, nothing else:
 *   1. Persist your study progress to data/progress.json
 *   2. Run lab code (TypeScript, via tsx) and stream its output back over SSE
 *
 * Security model (this server executes code, so it is treated as a privileged tool —
 * the same Domain 7 ideas you are studying, applied to your own machine):
 *   - Binds to 127.0.0.1 only: unreachable from the network.
 *   - Host allowlist: blocks DNS-rebinding attacks from malicious websites.
 *   - State-changing requests need a custom header + an allowlisted Origin, which forces a
 *     CORS preflight that this server never approves — so no other site can trigger a run.
 *   - The API key is read from .env at run time and handed only to the child process.
 *     It is never sent to the browser. The child gets a minimal environment (least privilege).
 */
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const PORT = 5174;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_FILE = path.join(ROOT, "data", "progress.json");
const RUNS_DIR = path.join(ROOT, "labs", ".runs");
const SANDBOX_DIR = path.join(ROOT, "labs", ".sandbox");
const RUN_TIMEOUT_MS = 150_000;

const ALLOWED_HOSTS = new Set(["127.0.0.1:5173", "localhost:5173", "127.0.0.1:5174", "localhost:5174"]);
const ALLOWED_ORIGINS = new Set(["http://127.0.0.1:5173", "http://localhost:5173"]);

function readApiKey(): string | undefined {
  // Re-read on every call so you can add the key without restarting.
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return undefined;
  const key = parseEnv(fs.readFileSync(envPath, "utf8")).ANTHROPIC_API_KEY?.trim();
  return key ? key : undefined;
}

const app = new Hono();

app.use("*", async (c, next) => {
  const host = c.req.header("host") ?? "";
  if (!ALLOWED_HOSTS.has(host)) return c.text("forbidden host", 403);
  if (c.req.method !== "GET") {
    const origin = c.req.header("origin");
    if (c.req.header("x-koan") !== "1") return c.text("missing x-koan header", 403);
    if (origin && !ALLOWED_ORIGINS.has(origin)) return c.text("forbidden origin", 403);
  }
  await next();
});

app.get("/api/health", (c) => c.json({ ok: true, keyConfigured: Boolean(readApiKey()) }));

/** One progress file per certification path: progress.json (Developer), progress-arch.json (Architect). */
function dataFile(track: string | undefined) {
  return track === "arch" ? path.join(ROOT, "data", "progress-arch.json") : DATA_FILE;
}

app.get("/api/progress", (c) => {
  const file = dataFile(c.req.query("track"));
  if (!fs.existsSync(file)) return c.json(null);
  return c.json(JSON.parse(fs.readFileSync(file, "utf8")));
});

app.put("/api/progress", async (c) => {
  const file = dataFile(c.req.query("track"));
  const body = await c.req.json();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Atomic write: a crash mid-write can never leave you with a corrupted progress file.
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(body, null, 2));
  fs.renameSync(tmp, file);
  return c.json({ ok: true });
});

let activeRun = false;

app.post("/api/run", async (c) => {
  const { labId, code } = (await c.req.json()) as { labId: string; code: string };
  if (!/^[a-z0-9-]{1,64}$/.test(labId ?? "") || typeof code !== "string" || code.length > 200_000) {
    return c.text("bad request", 400);
  }
  if (activeRun) return c.text("a lab is already running", 409);

  const apiKey = readApiKey();
  fs.mkdirSync(RUNS_DIR, { recursive: true });
  const sandbox = path.join(SANDBOX_DIR, labId);
  fs.rmSync(sandbox, { recursive: true, force: true }); // every run starts from a clean sandbox
  fs.mkdirSync(sandbox, { recursive: true });
  const file = path.join(RUNS_DIR, `${labId}.ts`);
  fs.writeFileSync(file, code);

  return streamSSE(c, async (stream) => {
    activeRun = true;
    const started = Date.now();
    const child = spawn(path.join(ROOT, "node_modules", ".bin", "tsx"), [file], {
      cwd: ROOT,
      env: {
        PATH: process.env.PATH ?? "",
        HOME: process.env.HOME ?? "",
        TERM: "dumb",
        NO_COLOR: "1",
        LAB_SANDBOX: sandbox,
        ...(apiKey ? { ANTHROPIC_API_KEY: apiKey } : {}),
      },
    });

    const timer = setTimeout(() => child.kill("SIGTERM"), RUN_TIMEOUT_MS);
    stream.onAbort(() => {
      child.kill("SIGTERM");
    });

    const send = (event: string, data: unknown) => stream.writeSSE({ event, data: JSON.stringify(data) });
    child.stdout.on("data", (d: Buffer) => void send("out", { text: d.toString() }));
    child.stderr.on("data", (d: Buffer) => void send("err", { text: d.toString() }));

    await new Promise<void>((resolve) => {
      child.on("close", async (exitCode, signal) => {
        clearTimeout(timer);
        await send("exit", { code: exitCode, signal, ms: Date.now() - started, timedOut: Date.now() - started >= RUN_TIMEOUT_MS });
        activeRun = false;
        resolve();
      });
    });
  });
});

serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" }, () => {
  console.log(`Kōan lab runner on http://127.0.0.1:${PORT} · API key ${readApiKey() ? "configured" : "NOT configured (add it to .env)"}`);
});
