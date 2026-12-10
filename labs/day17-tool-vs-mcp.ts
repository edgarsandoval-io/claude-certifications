/**
 * Lab 17 · One function, two doors
 *
 * The same capability — get_order_status(order_id) over a fake order table — is offered to
 * Claude in two ways:
 *
 *   Run A · CUSTOM TOOL on the Messages API. You write the JSON schema, Claude answers with a
 *           tool_use block, YOUR loop runs the function and sends back a tool_result.
 *   Run B · IN-PROCESS MCP SERVER in the Agent SDK. The same function is wrapped with tool()
 *           and served by createSdkMcpServer({ name: "orders" }). The SDK runs the loop.
 *
 * Watch the tool NAME Claude uses in each run, and where each handler actually executes.
 *
 * Run from the app, or: npx tsx labs/day17-tool-vs-mcp.ts
 */
import Anthropic from "@anthropic-ai/sdk";
import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

// The SDK run needs a working directory; use the throwaway sandbox (nothing is written to it).
const sandbox = process.env.LAB_SANDBOX ?? fs.mkdtempSync(path.join(process.cwd(), ".lab-"));
fs.mkdirSync(sandbox, { recursive: true });

const MODEL = "claude-haiku-5-5";
const QUESTION = "Where is my order A-1042, and when will it arrive?";

// ── The capability itself: plain code that lives in YOUR process, next to your data ─────────
const ORDERS: Record<string, { status: string; carrier: string; eta: string }> = {
  "A-1042": { status: "shipped", carrier: "DHL", eta: "2026-12-04" },
  "A-1043": { status: "processing", carrier: "-", eta: "2026-12-09" },
};
const handlerCalls = { A: 0, B: 0 };

function lookupOrder(orderId: string): string {
  const order = ORDERS[orderId];
  // A minimal, actionable result — including an explicit not-found the model can act on.
// (Kept as plain data here for brevity; Day 16's rule is to flag failures with is_error / isError.)
  return order
    ? JSON.stringify({ order_id: orderId, ...order })
    : JSON.stringify({ error: "not_found", order_id: orderId, hint: "Order IDs look like A-1042. Ask the customer to check it." });
}

// One description, used by both doors. It is the routing contract either way.
const DESCRIPTION =
  "Look up the shipping status, carrier and estimated delivery date of a customer order. " +
  "Call this whenever the user asks where an order is or when it will arrive. order_id looks like A-1042.";

// ── Run A · custom tool, your loop ────────────────────────────────────────────────────────────
async function runCustomTool() {
  console.log("── Run A · custom tool on the Messages API (your code runs the loop)");
  const client = new Anthropic();
  const tools: Anthropic.Tool[] = [
    {
      name: "get_order_status",
      description: DESCRIPTION,
      input_schema: {
        type: "object",
        properties: { order_id: { type: "string", description: "The order identifier, e.g. A-1042" } },
        required: ["order_id"],
      },
    },
  ];
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: QUESTION }];

  for (let turn = 1; turn <= 4; turn++) {
    const response = await client.messages.create({ model: MODEL, max_tokens: 1024, tools, messages });
    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason !== "tool_use") {
      const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ");
      console.log(`  💬 ${text.trim().slice(0, 200)}`);
      console.log(`  stop_reason: ${response.stop_reason} after ${turn} request(s)\n`);
      return;
    }

    // Claude asked for the tool. YOU execute it — Anthropic never sees your database.
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      console.log(`  → tool_use name="${block.name}" input=${JSON.stringify(block.input)}`);
      const { order_id } = block.input as { order_id?: string };
      handlerCalls.A++;
      results.push({ type: "tool_result", tool_use_id: block.id, content: lookupOrder(String(order_id ?? "")) });
    }
    messages.push({ role: "user", content: results });
  }
  console.log("  (stopped after 4 requests)\n");
}

// ── Run B · the same function as an in-process MCP server ─────────────────────────────────────
async function runInProcessMcp() {
  console.log("── Run B · in-process MCP server in the Agent SDK (the SDK runs the loop)");

  // tool(name, description, zod shape, handler) → an MCP tool definition.
  const getOrderStatus = tool(
    "get_order_status",
    DESCRIPTION,
    { order_id: z.string().describe("The order identifier, e.g. A-1042") },
    async (args) => {
      handlerCalls.B++; // still YOUR process: no extra server process, no network hop
      return { content: [{ type: "text", text: lookupOrder(args.order_id) }] };
    },
    // readOnlyHint: metadata (not enforcement) saying the tool changes nothing.
    // alwaysLoad: tool search defers MCP tool schemas by default; keep this one in the prompt
    // so the comparison with run A is like for like.
    { annotations: { readOnlyHint: true }, alwaysLoad: true },
  );

  // An MCP server that lives inside this Node process.
  const ordersServer = createSdkMcpServer({ name: "orders", version: "1.0.0", tools: [getOrderStatus] });

  try {
    for await (const message of query({
      prompt: QUESTION,
      options: {
        cwd: sandbox,
        model: MODEL,
        mcpServers: { orders: ordersServer }, // the key is the server name Claude will see
        tools: [], // no built-in tools at all: only the MCP tool remains
        allowedTools: ["mcp__orders__get_order_status"], // permission rules use the full MCP name
        permissionMode: "dontAsk", // anything not pre-approved is denied, never waits for a human
        settingSources: [], // don't load your personal Claude Code settings into a lab
        maxTurns: 4,
        maxBudgetUsd: 0.1,
      },
    })) {
      if (message.type === "system" && message.subtype === "init") {
        const servers = message.mcp_servers.map((s) => `${s.name}:${s.status}`).join(", ");
        console.log(`  init · mcp servers [${servers}] · tools [${message.tools.join(", ")}]`);
      }
      if (message.type === "assistant") {
        for (const block of message.message.content) {
          if (block.type === "tool_use") console.log(`  → tool_use name="${block.name}" input=${JSON.stringify(block.input)}`);
          if (block.type === "text" && block.text.trim()) console.log(`  💬 ${block.text.trim().slice(0, 200)}`);
        }
      }
      if (message.type === "result") {
        console.log(`  result: ${message.subtype} · turns ${message.num_turns} · est. cost $${message.total_cost_usd.toFixed(4)}`);
        if (message.permission_denials.length) {
          console.log(`  permission_denials: ${JSON.stringify(message.permission_denials.map((d) => d.tool_name))}`);
        }
        console.log("");
      }
    }
  } catch (error) {
    // A one-shot query() throws after yielding an error result (e.g. a cap was hit).
    console.log(`  query ended with an error: ${error instanceof Error ? error.message : String(error)}\n`);
  }
}

await runCustomTool();
await runInProcessMcp();

console.log("Summary");
console.log(`  handler calls in this process → custom tool: ${handlerCalls.A} · in-process MCP tool: ${handlerCalls.B}`);
console.log(
  "  Same code, same process. What differs: the tool's name, who runs the loop, and reach —\n" +
    "  move the server to stdio/HTTP and every MCP client (Claude Code, Desktop, other agents) could use it.",
);
