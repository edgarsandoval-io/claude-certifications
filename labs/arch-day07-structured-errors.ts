/**
 * Architect lab 07 · "Operation failed" vs an error the agent can act on
 *
 * Task statement 2.2 (structured error responses) with a piece of 2.3 (forced tool_choice).
 * This is step 3 of the guide's Exercise 1: "include errorCategory, isRetryable boolean, and
 * human-readable descriptions. Test that the agent handles each error type appropriately
 * (retrying transient errors, explaining business errors to the user)."
 *
 * A customer asks for a $900 refund. Two tools, two scripted failures:
 *   lookup_order    the order service TIMES OUT on the first call, then works   → transient
 *   process_refund  orders above $500 can never be refunded automatically       → business
 *
 * The SAME conversation runs twice. Only the shape of the tools' error results changes:
 *   RUN A  uniform     every failure returns isError: true + "Operation failed"
 *   RUN B  structured  every failure returns isError: true + { errorCategory, isRetryable, message }
 *
 * Between the model and the tools sits a small recovery layer (what a subagent does locally):
 * it retries a failed call up to 3 attempts, but ONLY if the error says a retry can help.
 * With a uniform error it cannot tell, so it has to retry everything.
 *
 * To keep both runs identical up to the errors, the two tool calls are forced with
 * tool_choice { type: "tool", name } (first lookup_order, then process_refund in a follow-up
 * turn), and the last turn uses tool_choice "none" so the model must write the customer reply.
 * Haiku 5.5 accepts forced tool_choice; the newest Opus, Sonnet and Fable models reject it.
 *
 * Run from the app, or: npx tsx labs/arch-day07-structured-errors.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";
const MAX_ATTEMPTS = 3; // local recovery: at most 3 attempts per tool call

const SYSTEM =
  "You are the support agent for Acme Shop. Use the tool results you are given. " +
  "In your final reply, tell the customer in two sentences what happened and what happens next.";
const CUSTOMER = "Hi, order ORD-7731 arrived broken. Please refund the full $900.";

const TOOLS: Anthropic.Tool[] = [
  {
    name: "lookup_order",
    description: "Returns status and total of ONE order, given its order ID (format ORD-####, e.g. ORD-7731).",
    input_schema: { type: "object", properties: { order_id: { type: "string" } }, required: ["order_id"] },
  },
  {
    name: "process_refund",
    description: "Refunds an order to the original payment method, given the order ID and the amount in USD.",
    input_schema: {
      type: "object",
      properties: { order_id: { type: "string" }, amount: { type: "number" } },
      required: ["order_id", "amount"],
    },
  },
];

// ── The backend: scripted failures, so both runs meet exactly the same problems ──────────────
type ErrorCategory = "transient" | "validation" | "business" | "permission";
class ToolFailure extends Error {
  constructor(
    public errorCategory: ErrorCategory,
    public isRetryable: boolean,
    message: string, // human-readable; for business errors, something the agent can say to the customer
  ) {
    super(message);
  }
}

function makeBackend() {
  const calls = { lookup_order: 0, process_refund: 0 };
  return {
    calls,
    lookup_order(input: Record<string, unknown>) {
      calls.lookup_order++;
      // Transient: the first call times out whatever the input is. The second one works.
      if (calls.lookup_order === 1) {
        throw new ToolFailure("transient", true, "The order service timed out. The same call can be tried again.");
      }
      if (!/7731/.test(String(input.order_id))) {
        throw new ToolFailure("validation", false, `"${input.order_id}" is not a known order ID. Order IDs look like ORD-7731.`);
      }
      return { order_id: "ORD-7731", status: "delivered", total_usd: 900 };
    },
    process_refund(_input: Record<string, unknown>) {
      calls.process_refund++;
      // Business rule: a policy violation. No number of retries changes the policy.
      throw new ToolFailure(
        "business",
        false,
        "Orders above $500 cannot be refunded automatically. A refund specialist has to approve this one; the customer can expect an answer within one business day.",
      );
    },
  };
}
type Backend = ReturnType<typeof makeBackend>;
type ToolName = "lookup_order" | "process_refund";

// ── The tool layer: an MCP-shaped result. A failure is a RESULT with isError: true. ──────────
type McpResult = { content: [{ type: "text"; text: string }]; isError: boolean };
type Style = "uniform" | "structured";

function callTool(backend: Backend, style: Style, name: ToolName, input: Record<string, unknown>): McpResult {
  try {
    const data = backend[name](input);
    return { content: [{ type: "text", text: JSON.stringify(data) }], isError: false };
  } catch (err) {
    const f = err as ToolFailure;
    const text =
      style === "uniform"
        ? "Operation failed" // RUN A: every failure looks the same
        : JSON.stringify({ errorCategory: f.errorCategory, isRetryable: f.isRetryable, message: f.message }); // RUN B
    return { content: [{ type: "text", text }], isError: true };
  }
}

// ── Local recovery: retry only what the error says is worth retrying ─────────────────────────
function readRetryFlag(result: McpResult): boolean | null {
  try {
    const meta = JSON.parse(result.content[0].text) as { isRetryable?: unknown };
    return typeof meta.isRetryable === "boolean" ? meta.isRetryable : null;
  } catch {
    return null; // "Operation failed" carries no metadata
  }
}

function callWithRecovery(backend: Backend, style: Style, name: ToolName, input: Record<string, unknown>): McpResult {
  let result = callTool(backend, style, name, input);
  for (let attempt = 1; result.isError; attempt++) {
    const flag = readRetryFlag(result);
    const shown = result.content[0].text.slice(0, 96);
    if (flag === false) {
      console.log(`     attempt ${attempt} ✗ ${shown}…\n       isRetryable: false → stop, pass it to the model`);
      break;
    }
    if (attempt === MAX_ATTEMPTS) {
      console.log(`     attempt ${attempt} ✗ ${shown}\n       out of attempts → pass it to the model`);
      break;
    }
    const why = flag === true ? "isRetryable: true → retry" : "no metadata, cannot tell → retry anyway";
    console.log(`     attempt ${attempt} ✗ ${shown}\n       ${why}`);
    result = callTool(backend, style, name, input);
    if (!result.isError) console.log(`     attempt ${attempt + 1} ✓ ${result.content[0].text}`);
  }
  return result;
}

// ── One conversation: forced lookup_order → forced process_refund → reply in text ───────────
async function run(style: Style) {
  const backend = makeBackend();
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: CUSTOMER }];

  for (const name of ["lookup_order", "process_refund"] as const) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 300,
      system: SYSTEM,
      tools: TOOLS,
      // Forced selection: this tool is called on this turn. The next step is a follow-up turn.
      tool_choice: { type: "tool", name, disable_parallel_tool_use: true },
      messages,
    });
    const use = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (!use) throw new Error(`expected a ${name} call, got stop_reason ${response.stop_reason}`);
    console.log(`\n   → ${name}(${JSON.stringify(use.input)})`);
    const result = callWithRecovery(backend, style, name, use.input as Record<string, unknown>);
    messages.push({ role: "assistant", content: response.content });
    // MCP calls the flag isError; the Messages API tool_result block calls it is_error.
    messages.push({
      role: "user",
      content: [{ type: "tool_result", tool_use_id: use.id, content: result.content[0].text, is_error: result.isError }],
    });
  }

  const final = await client.messages.create({
    model: MODEL,
    max_tokens: 800,
    output_config: { effort: "low" },
    system: SYSTEM,
    tools: TOOLS,
    tool_choice: { type: "none" }, // no more tool calls: write the reply
    messages,
  });
  const reply = final.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ").replace(/\s+/g, " ").trim();
  console.log(`\n   💬 reply to the customer: ${reply}`);
  return backend.calls;
}

console.log(`customer: ${CUSTOMER}`);
const table: Record<string, Record<string, number | string>> = {};
for (const style of ["uniform", "structured"] as const) {
  console.log(`\n══ RUN ${style === "uniform" ? "A · uniform errors (\"Operation failed\")" : "B · structured errors (errorCategory + isRetryable + message)"}`);
  const calls = await run(style);
  table[style] = {
    "lookup_order backend calls": calls.lookup_order,
    "process_refund backend calls": calls.process_refund,
    "wasted retries": calls.process_refund - 1,
    "the model was told": style === "uniform" ? "Operation failed" : "business · not retryable · why",
  };
}

console.log("\n── Same failures, same recovery code. Only the error shape changed ──");
console.table(table);
console.log("The transient timeout is retried in both runs. Only the structured error lets the code skip the");
console.log("refund retries that can never succeed, and gives the model something true to tell the customer.");
