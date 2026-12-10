/**
 * Lab 06 · Error classes: what gets retried, and who retries it
 *
 * Eight scenarios, one classifier. Three hit the REAL API with requests that fail before any
 * inference happens (bad request, bad model, bad key), so they cost nothing. Five come from a
 * tiny FAKE server on localhost, so you can see 429 / 529 / timeouts / a mid-stream error /
 * a refusal without hammering Anthropic's infrastructure.
 *
 * A counting `fetch` wrapper records how many HTTP attempts the SDK made for each scenario.
 * That number is the whole lesson: the SDK quietly retries the transient errors (connection
 * errors, timeouts, 408, 409, 429, >= 500) up to maxRetries (default 2 → 3 attempts), honoring
 * `retry-after` when the server sends it. It does NOT retry other 4xx (400/401/403/404), and it does NOT retry an error
 * that arrives inside a stream after a 200.
 *
 * Run from the app, or: npx tsx labs/day06-error-classes.ts
 */
import Anthropic from "@anthropic-ai/sdk";
import http from "node:http";
import type { AddressInfo } from "node:net";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const MODEL = "claude-haiku-5-5";

// ── 1. Count every HTTP attempt the SDK makes ────────────────────────────────────────────────
let attempts = 0;
const countingFetch: typeof fetch = (input, init) => {
  attempts++;
  return fetch(input, init);
};

// ── 2. A fake Anthropic endpoint. The first path segment picks the behavior. ─────────────────
const hits: Record<string, number> = {};
const okMessage = (stop_reason: string, text: string) =>
  JSON.stringify({
    id: "msg_fake", type: "message", role: "assistant", model: MODEL,
    content: text ? [{ type: "text", text }] : [],
    stop_reason, stop_sequence: null, stop_details: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });
const apiError = (type: string, message: string) => JSON.stringify({ type: "error", error: { type, message } });

const server = http.createServer((req, res) => {
  const scenario = (req.url ?? "").split("/")[1];
  const n = (hits[scenario] = (hits[scenario] ?? 0) + 1);
  req.resume(); // drain the request body
  const json = { "content-type": "application/json" };

  switch (scenario) {
    case "rate-limited": // 429 with retry-after on the first attempt, then success
      if (n === 1) return res.writeHead(429, { ...json, "retry-after": "1" }).end(apiError("rate_limit_error", "Too many requests"));
      return res.writeHead(200, json).end(okMessage("end_turn", "ok after waiting"));
    case "overloaded": // 529 every time
      return res.writeHead(529, json).end(apiError("overloaded_error", "Overloaded"));
    case "slow": // never answers in time → client timeout
      setTimeout(() => !res.destroyed && res.writeHead(200, json).end(okMessage("end_turn", "too late")), 2000).unref();
      return;
    case "mid-stream": // HTTP 200, a few deltas, then an error EVENT inside the stream
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write(`event: message_start\ndata: ${JSON.stringify({ type: "message_start", message: { id: "msg_fake", type: "message", role: "assistant", model: MODEL, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 0 } } })}\n\n`);
      res.write(`event: content_block_start\ndata: ${JSON.stringify({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } })}\n\n`);
      res.write(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "The refund policy allows" } })}\n\n`);
      res.write(`event: error\ndata: ${apiError("overloaded_error", "Overloaded")}\n\n`);
      return res.end(); // no message_delta, no message_stop: the answer is INCOMPLETE
    case "refusal": // HTTP 200, no exception — the failure lives in stop_reason
      return res.writeHead(200, json).end(okMessage("refusal", ""));
    default:
      return res.writeHead(404, json).end(apiError("not_found_error", "unknown fake scenario"));
  }
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const FAKE = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

// ── 3. The classifier: map an error to the recovery it deserves ──────────────────────────────
// Most specific class first. APIConnectionTimeoutError ⊂ APIConnectionError ⊂ APIError, and
// OverloadedError (529) ⊂ InternalServerError (5xx) — order matters.
function classify(err: unknown): string {
  if (err instanceof Anthropic.APIConnectionTimeoutError) return "TRANSIENT · timeout → retry with backoff (and check your timeout value: TS uses ms)";
  if (err instanceof Anthropic.APIConnectionError) return "TRANSIENT · network → retry with backoff";
  if (err instanceof Anthropic.RateLimitError) return "TRANSIENT · 429 → wait for retry-after, back off, smooth traffic";
  if (err instanceof Anthropic.OverloadedError) return "TRANSIENT · 529 → back off; after retries, maybe an evaluated fallback model";
  if (err instanceof Anthropic.InternalServerError) return "TRANSIENT · 5xx → retry with backoff";
  if (err instanceof Anthropic.BadRequestError) return "PERMANENT · 400 → fix the request. Retrying sends the same bad request";
  if (err instanceof Anthropic.AuthenticationError) return "PERMANENT · 401 → fix the credential. Never retry";
  if (err instanceof Anthropic.PermissionDeniedError) return "PERMANENT · 403 → fix access/workspace. Never retry";
  if (err instanceof Anthropic.NotFoundError) return "PERMANENT · 404 → fix the model ID / resource. Never retry";
  // An error EVENT inside a stream has no HTTP status and is a plain APIError — classify by .type.
  if (err instanceof Anthropic.APIError && err.status === undefined && err.type) {
    const transient = ["overloaded_error", "api_error", "rate_limit_error", "timeout_error"].includes(err.type);
    return `MID-STREAM · ${err.type} → ${transient ? "discard the partial answer and re-issue the request" : "treat as permanent"}`;
  }
  return "UNKNOWN → surface it; don't guess";
}

// ── 4. Run each scenario and print a trace line ──────────────────────────────────────────────
const real = new Anthropic({ fetch: countingFetch }); // the real API, default maxRetries = 2
const fake = (path: string, opts: { timeout?: number; maxRetries?: number } = {}) =>
  new Anthropic({ apiKey: "fake-key", baseURL: `${FAKE}/${path}`, fetch: countingFetch, ...opts });
const hello: Anthropic.MessageParam[] = [{ role: "user", content: "Say hi." }];

async function scenario(name: string, run: () => Promise<string>) {
  attempts = 0;
  const t0 = Date.now();
  let outcome: string;
  try {
    outcome = `no exception → ${await run()}`;
  } catch (err) {
    const status = err instanceof Anthropic.APIError ? err.status ?? "none" : "n/a";
    const type = err instanceof Anthropic.APIError ? err.type ?? "-" : "-";
    outcome = `${(err as Error).name} (status=${status}, type=${type})\n      ↳ ${classify(err)}`;
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n▸ ${name}\n    HTTP attempts: ${attempts} · ${secs}s\n    ${outcome}`);
}

console.log("Predict first: which scenarios will the SDK retry ON ITS OWN (attempts > 1)?");

await scenario("400 · malformed request (empty messages) — real API", async () => {
  await real.messages.create({ model: MODEL, max_tokens: 16, messages: [] });
  return "unexpected success";
});
await scenario("404 · model ID with a typo — real API", async () => {
  await real.messages.create({ model: "claude-haiku-5.5", max_tokens: 16, messages: hello });
  return "unexpected success";
});
await scenario("401 · wrong API key — real API", async () => {
  const badKey = new Anthropic({ apiKey: "sk-ant-not-a-real-key", fetch: countingFetch });
  await badKey.messages.create({ model: MODEL, max_tokens: 16, messages: hello });
  return "unexpected success";
});
await scenario("429 · rate limited once, with retry-after: 1 — fake server", async () => {
  const msg = await fake("rate-limited").messages.create({ model: MODEL, max_tokens: 16, messages: hello });
  return `stop_reason=${msg.stop_reason} (the SDK waited for retry-after, then succeeded)`;
});
await scenario("529 · overloaded on every attempt — fake server", async () => {
  await fake("overloaded").messages.create({ model: MODEL, max_tokens: 16, messages: hello });
  return "unexpected success";
});
await scenario("timeout · server too slow, timeout: 300 (ms!), maxRetries: 1 — fake server", async () => {
  await fake("slow", { timeout: 300, maxRetries: 1 }).messages.create({ model: MODEL, max_tokens: 16, messages: hello });
  return "unexpected success";
});
let partial = "";
await scenario("mid-stream · HTTP 200, then an overloaded_error EVENT — fake server", async () => {
  const stream = fake("mid-stream").messages.stream({ model: MODEL, max_tokens: 16, messages: hello });
  stream.on("text", (delta) => (partial += delta));
  // finalMessage() resolves only after message_stop. Here it rejects instead.
  const msg = await stream.finalMessage();
  return `stop_reason=${msg.stop_reason}`;
});
console.log(`    partial text received before the error: "${partial}" ← never show this as a complete answer`);
await scenario("refusal · HTTP 200 with stop_reason \"refusal\" — fake server", async () => {
  const msg = await fake("refusal").messages.create({ model: MODEL, max_tokens: 16, messages: hello });
  // No exception at all. Code that only has a catch block will read an empty content array.
  if (msg.stop_reason === "refusal") return "stop_reason=refusal → handle as an OUTCOME (log, show a safe message); retrying the same request won't help";
  return `stop_reason=${msg.stop_reason}`;
});

server.closeAllConnections();
server.close();
console.log("\nThe pattern: transient → retried (by the SDK first, then by you, with a cap). Permanent → 1 attempt, fix the request.");
console.log("Mid-stream errors and refusals arrive after a 200: only code that checks for them will notice.");
