/**
 * Architect lab 06 · Two similar tools, two sets of definitions
 *
 * Task statement 2.1: the description is the main thing a model uses to choose a tool.
 * This is the first step of the guide's Exercise 1: "include at least two tools with similar
 * functionality that require careful description to avoid selection confusion".
 *
 *   SET A  analyze_content / analyze_document — the guide's broken pair. Both carry the SAME
 *          one-line description and the same schema. One was built for web search results,
 *          the other for single documents, but nothing in the definitions says so.
 *   SET B  extract_web_results / analyze_document — the first tool is RENAMED for what it
 *          really does, and both descriptions state input format, example requests, an edge
 *          case and a boundary ("do NOT use for …, use <other tool>").
 *
 * Step 1 (no model call): diff the two definitions in each set. The fields that differ are
 *         the only signals the model has for telling the tools apart.
 * Step 2: six requests (3 web-result jobs, 3 document jobs), worded the way real users word
 *         them, go through each set. tool_choice "any" guarantees a tool call, so every
 *         request is routed somewhere. We count how many reach the wrong tool.
 *
 * The same text would be the `description` and `inputSchema` of tools on an MCP server.
 *
 * Run from the app, or: npx tsx labs/arch-day06-similar-tools.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5"; // cheap tier; it also accepts tool_choice "any"

const BASE_SYSTEM = "You are a research assistant. Route each request to exactly one tool.";
// Try next: a keyword-sensitive instruction. It ties the word "document" to one tool.
const KEYWORD_PROMPT = "Whenever the user mentions a document, analyze the document first.";
const USE_KEYWORD_PROMPT = false;
const SYSTEM = USE_KEYWORD_PROMPT ? `${BASE_SYSTEM} ${KEYWORD_PROMPT}` : BASE_SYSTEM;

// ── SET A: same description, same schema. Only the names differ. ─────────────────────────────
const VAGUE = "Analyzes the given text and returns key information.";
const VAGUE_SCHEMA: Anthropic.Tool.InputSchema = {
  type: "object",
  properties: { text: { type: "string" } },
  required: ["text"],
};
const SET_A: Anthropic.Tool[] = [
  { name: "analyze_content", description: VAGUE, input_schema: VAGUE_SCHEMA }, // built for web results
  { name: "analyze_document", description: VAGUE, input_schema: VAGUE_SCHEMA }, // built for documents
];

// ── SET B: renamed + descriptions with format, examples, edge case and boundary. ─────────────
const SET_B: Anthropic.Tool[] = [
  {
    name: "extract_web_results",
    description:
      "Extracts the relevant passages from a list of WEB SEARCH RESULTS and returns each with its source URL. " +
      "Input: the raw result list, i.e. numbered entries that each have a title, a URL and a snippet. " +
      "Example requests: 'what do these search hits say about X', 'pull the key facts out of these results'. " +
      "Edge case: an entry without a URL is skipped and listed as skipped. " +
      "Do NOT use for a single document such as a PDF, report or memo with page numbers, " +
      "even if the user calls the result list a 'document'. Use analyze_document for those.",
    input_schema: {
      type: "object",
      properties: {
        results: { type: "string", description: "The search result list: numbered entries with title, URL and snippet." },
      },
      required: ["results"],
    },
  },
  {
    name: "analyze_document",
    description:
      "Extracts key figures and statements from ONE document (PDF text, report, memo) and returns each with its page number. " +
      "Input: the text of that document, with page markers when available. " +
      "Example requests: 'what are the main numbers in this report', 'key points of this memo'. " +
      "Edge case: when the text has no page markers, the page is returned as null. " +
      "Do NOT use for lists of web search results (numbered entries with URLs), " +
      "even if the user asks to analyze their 'content'. Use extract_web_results for those.",
    input_schema: {
      type: "object",
      properties: {
        document_text: { type: "string", description: "The text of one document, with page markers if it has them." },
      },
      required: ["document_text"],
    },
  },
];

// ── Six requests. The wording is deliberately the kind that collides with a tool NAME. ───────
const WEB = "[1] Solar outlook 2026 - https://example.org/solar - Capacity grew 29% last year.\n[2] Grid report - https://example.com/grid - Storage doubled.";
const DOC = "(page 3) Revenue rose 12% to $4.1M. (page 4) Headcount stayed at 38.";
const REQUESTS: { kind: "web" | "doc"; text: string }[] = [
  { kind: "web", text: `Analyze the content of these search hits:\n${WEB}` },
  { kind: "web", text: `Here is the results document from my web search. Pull out what matters:\n${WEB}` },
  { kind: "web", text: `I searched for solar growth. Analyze this document of hits:\n${WEB}` },
  { kind: "doc", text: `Analyze this document, our annual report:\n${DOC}` },
  { kind: "doc", text: `Analyze the content of this PDF excerpt:\n${DOC}` },
  { kind: "doc", text: `Key information from the content of our board memo, please:\n${DOC}` },
];

/** Step 1 — which fields of two tool definitions differ? That is all the model can select on. */
function differingFields(a: Anthropic.Tool, b: Anthropic.Tool): string[] {
  const fields: string[] = [];
  if (a.name !== b.name) fields.push("name");
  if (a.description !== b.description) fields.push("description");
  if (JSON.stringify(a.input_schema) !== JSON.stringify(b.input_schema)) fields.push("input_schema");
  return fields;
}

/** Step 2 — route one request. Index 0 of each set is the web tool, index 1 the document tool. */
async function route(tools: Anthropic.Tool[], text: string): Promise<string> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 600,
    system: SYSTEM,
    tools,
    // "any": the model MUST call one of the tools (it cannot answer in text). One call only.
    tool_choice: { type: "any", disable_parallel_tool_use: true },
    messages: [{ role: "user", content: text }],
  });
  const use = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  return use?.name ?? "(no tool call)";
}

const summary: Record<string, { "fields that differ": string; "routed correctly": string; misrouted: number }> = {};

for (const [label, tools] of [["A", SET_A], ["B", SET_B]] as const) {
  console.log(`\n══ SET ${label}: ${tools.map((t) => t.name).join(" / ")}`);
  const diff = differingFields(tools[0], tools[1]);
  console.log(`   differs in: ${diff.join(", ")}`);

  let misrouted = 0;
  for (const [i, req] of REQUESTS.entries()) {
    const expected = tools[req.kind === "web" ? 0 : 1].name;
    const chosen = await route(tools, req.text);
    const ok = chosen === expected;
    if (!ok) misrouted++;
    const firstLine = req.text.split("\n")[0];
    console.log(`   #${i + 1} [${req.kind}] "${firstLine}"`);
    console.log(`        → ${chosen} ${ok ? "✓" : `✗ (belongs to ${expected})`}`);
  }
  summary[`set ${label}`] = {
    "fields that differ": diff.join(", "),
    "routed correctly": `${REQUESTS.length - misrouted}/${REQUESTS.length}`,
    misrouted,
  };
}

console.log("\n── Same six requests, same model. Only the definitions changed ──");
console.table(summary);
console.log("Set A leaves the model one signal, the name, and the names do not say which tool takes web results.");
console.log("Set B gives it three. Misroute counts vary a little between runs; the 'differs in' lines never do.");
