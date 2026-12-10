/**
 * Architect Lab 02 · A coordinator, two parallel subagents, and what crosses over
 *
 * A miniature of the guide's multi-agent research pipeline, written by hand on the Messages API
 * so every hand-off is visible:
 *
 *   1 · The COORDINATOR (a model) receives a research question and delegates with a Task tool.
 *       Watch how many Task calls arrive in ONE response.
 *   2 · Your code runs the two SUBAGENTS concurrently. Each is a separate request with its own
 *       system prompt and an empty history: the Task prompt is all it receives from the coordinator.
 *       (Their "search results" are private material the harness gives each subagent — the
 *       coordinator never sees it. Only the findings come back.)
 *   3 · The SYNTHESIS subagent runs twice:
 *         A · with the bare instruction "synthesize the findings from the web search and document analysis"
 *         B · with the findings pasted into its prompt, each one carrying its source
 *
 * The two figures the subagents can find (37.4% and 11.8%) are invented for this lab, so a model
 * can only produce them if it was actually given them.
 *
 * In the Agent SDK the same parts are: `agents: { name: { description, prompt, tools } }`, a
 * coordinator whose allowedTools include the spawning tool ("Task" in the exam guide; current
 * SDK releases name it "Agent"), and the tool's `prompt` string as the only channel to a subagent.
 * A full coordinator would also receive the findings back as tool results and decide the next
 * step itself; here code plays that part so the A/B comparison is repeatable.
 *
 * Run from the app, or: npx tsx labs/arch-day02-research-pipeline.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";
const QUESTION = "Did the move to remote work change productivity at mid-size software companies? Use both public web sources and our internal documents.";
const MARKERS = ["37.4", "11.8"]; // invented figures: one per subagent
const SOURCES = ["example.org/northwind-survey-2026", "internal-engineering-report-q3.pdf"];

// ── Subagent definitions: the three parts the guide names (description, system prompt, tools) ──
type SubagentType = "web_search" | "doc_analysis";
const FINDING_FORMAT =
  "Return ONLY a JSON array. Each element: {\"claim\": string, \"evidence\": short quote, \"source\": URL or document name, \"published_or_page\": string}. " +
  "Keep content (claim, evidence) and metadata (source, published_or_page) in separate fields. At most 3 elements.";

const AGENTS: Record<SubagentType, { description: string; prompt: string; privateMaterial: string }> = {
  web_search: {
    description: "Searches public web sources and returns findings with their URLs. Use for surveys, studies and news.",
    prompt: `You are a web research subagent. Extract findings relevant to the task from your search results. ${FINDING_FORMAT}`,
    // Stands in for what this subagent's own search tool returned. Lives only in ITS context.
    privateMaterial:
      "SEARCH RESULT 1 — https://example.org/northwind-survey-2026 (published 2026-03-14)\n" +
      "Northwind Workplace Survey 2026: of 2,180 engineers at companies with 200–2,000 staff, 37.4% said they ship more per sprint when remote; 21% said less.\n\n" +
      "SEARCH RESULT 2 — https://example.org/blog/office-is-back (published 2025-11-02)\n" +
      "Opinion piece. No data. Argues that hallway conversations cannot be replaced.",
  },
  doc_analysis: {
    description: "Reads internal documents and returns findings with document name and page. Use for company reports.",
    prompt: `You are a document analysis subagent. Extract findings relevant to the task from the document you were given. ${FINDING_FORMAT}`,
    privateMaterial:
      "DOCUMENT — internal-engineering-report-q3.pdf\n" +
      "[page 12] After the remote-first policy, merged pull requests per engineer rose 11.8% year over year.\n" +
      "[page 19] Onboarding time for new hires went from 23 to 31 working days in the same period.",
  },
};

const textOf = (m: Anthropic.Message) => m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();

/** A subagent run: fresh history, its own system prompt, and ONLY the delegation prompt from the coordinator. */
async function runSubagent(type: SubagentType, delegationPrompt: string): Promise<{ type: SubagentType; findings: string; seconds: number }> {
  const started = Date.now();
  const agent = AGENTS[type];
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: agent.prompt,
    messages: [{ role: "user", content: `TASK FROM COORDINATOR:\n${delegationPrompt}\n\nYOUR MATERIAL:\n${agent.privateMaterial}` }],
  });
  return { type, findings: textOf(response), seconds: (Date.now() - started) / 1000 };
}

// ── 1 · The coordinator decides what to delegate ──────────────────────────────────────────────
console.log("1 · Coordinator");
const taskTool: Anthropic.Tool = {
  name: "Task",
  description:
    "Spawn a subagent. It starts with an EMPTY context: it sees only the prompt you write here. " +
    `web_search: ${AGENTS.web_search.description} doc_analysis: ${AGENTS.doc_analysis.description}`,
  input_schema: {
    type: "object",
    properties: {
      subagent_type: { type: "string", enum: ["web_search", "doc_analysis"] },
      prompt: { type: "string", description: "The complete brief: the research goal, the scope for this subagent, and what a good answer contains." },
    },
    required: ["subagent_type", "prompt"],
  },
};

const coordinator = await client.messages.create({
  model: MODEL,
  max_tokens: 2000,
  system:
    "You are a research coordinator. You never research yourself: you delegate with the Task tool. " +
    "Give each subagent a distinct scope so they do not duplicate work. State the goal and what a good answer contains, not a step-by-step procedure. " +
    "When subtasks are independent, emit all Task calls in the same response so they run in parallel.",
  tools: [taskTool],
  messages: [{ role: "user", content: QUESTION }],
});

const taskCalls = coordinator.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
console.log(`   stop_reason=${coordinator.stop_reason} · Task calls in this ONE response: ${taskCalls.length}`);
const briefs = new Map<SubagentType, string>();
for (const call of taskCalls) {
  const input = call.input as { subagent_type?: SubagentType; prompt?: string };
  if (input.subagent_type && input.prompt && input.subagent_type in AGENTS) {
    briefs.set(input.subagent_type, input.prompt);
    console.log(`   → Task(${input.subagent_type}): "${input.prompt.slice(0, 120)}${input.prompt.length > 120 ? "…" : ""}"`);
  }
}
// If the coordinator skipped one, use a default brief so the rest of the lab still runs.
for (const type of Object.keys(AGENTS) as SubagentType[]) {
  if (!briefs.has(type)) {
    briefs.set(type, `Research goal: ${QUESTION} Your scope: ${type === "web_search" ? "public web sources only" : "internal documents only"}. Report measured effects with their source.`);
    console.log(`   (no Task call for ${type} in that response — using a default brief)`);
  }
}

// ── 2 · Subagents run concurrently ────────────────────────────────────────────────────────────
console.log("\n2 · Subagents (started together)");
const wallStart = Date.now();
const results = await Promise.all([...briefs].map(([type, prompt]) => runSubagent(type, prompt)));
const wall = (Date.now() - wallStart) / 1000;
for (const r of results) console.log(`   ${r.type}: ${r.seconds.toFixed(1)}s\n      ${r.findings.replace(/\s+/g, " ").slice(0, 260)}…`);
const sum = results.reduce((s, r) => s + r.seconds, 0);
console.log(`   wall clock ${wall.toFixed(1)}s · one after another would be ≈ ${sum.toFixed(1)}s`);

// ── 3 · Synthesis, with and without the findings ──────────────────────────────────────────────
const SYNTH_SYSTEM =
  "You are a synthesis subagent. Combine the findings you are given into an answer of at most three sentences. " +
  "Quote figures exactly and name the source of each one. If you were given no findings, say so plainly — never invent them.";

async function synthesize(prompt: string): Promise<string> {
  const response = await client.messages.create({ model: MODEL, max_tokens: 1000, system: SYNTH_SYSTEM, messages: [{ role: "user", content: prompt }] });
  return textOf(response);
}

// A · relies on "inheritance" that does not exist: the subagent has no idea what "the findings" are.
const promptA = `Synthesize the findings from the web search and document analysis into an answer to: ${QUESTION}`;
// B · the complete findings travel inside the prompt, each block labeled with the agent it came from.
const promptB =
  `Research goal: ${QUESTION}\n` +
  "A good answer states each measured effect with its figure and source, and says where the evidence is thin.\n\n" +
  results.map((r) => `<findings from="${r.type}">\n${r.findings}\n</findings>`).join("\n\n");

console.log("\n3 · Synthesis subagent");
const [answerA, answerB] = await Promise.all([synthesize(promptA), synthesize(promptB)]);

function report(label: string, promptChars: number, answer: string) {
  const figures = MARKERS.filter((m) => answer.includes(m));
  const sources = SOURCES.filter((s) => answer.includes(s));
  console.log(`   ${label} · prompt ${promptChars} chars`);
  console.log(`      figures found by the subagents that appear in the answer: ${figures.length} of ${MARKERS.length}${figures.length ? ` (${figures.join(", ")})` : ""}`);
  console.log(`      sources named: ${sources.length} of ${SOURCES.length}`);
  console.log(`      "${answer.replace(/\s+/g, " ").slice(0, 300)}${answer.length > 300 ? "…" : ""}"`);
}
report("A · instruction only   ", promptA.length, answerA);
report("B · findings in prompt ", promptB.length, answerB);

console.log("\nNothing reaches a subagent unless it is written into its prompt. Run A did not fail to remember: it was never told.");
