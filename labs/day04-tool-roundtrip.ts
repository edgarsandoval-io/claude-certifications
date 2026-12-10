/**
 * Lab 04 · The tool-use round trip, shape by shape
 *
 * Claude never runs your tools. It sends back a `tool_use` block (a request), stops with
 * stop_reason "tool_use", and waits. YOUR code runs the tool and answers in the NEXT request
 * with a `tool_result` block that points at the call through `tool_use_id`.
 *
 * Part 1 prints the shape of every message on the wire, so you can see exactly what goes
 * in and comes out at each step. The question names three cities, so expect PARALLEL calls:
 * several tool_use blocks in one assistant turn, answered by ONE user message of results.
 * One city is missing from our fake database, so one result goes back with is_error: true.
 *
 * Part 2 sends a forced tool_choice to two different models. Predict before you run.
 *
 * Run from the app, or: npx tsx labs/day04-tool-roundtrip.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";
const MAX_TURNS = 4; // a hard cap, as always (Day 3)

// ── The tool definition: name + description + JSON Schema for the input ──
// strict: true guarantees tool_use.input validates against the schema exactly.
// It requires additionalProperties: false; `required` lists the fields that must always be present.
const tools: Anthropic.Tool[] = [
  {
    name: "get_weather",
    description:
      "Get the current weather for ONE city. Call it once per city; for several cities, call it several times in the same turn.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { city: { type: "string", description: "City name, e.g. Paris" } },
      required: ["city"],
      additionalProperties: false,
    },
  },
];

// A fake weather service. Lima is deliberately missing.
const WEATHER: Record<string, string> = { paris: "11°C, light rain", tokyo: "16°C, clear" };

function runTool(block: Anthropic.ToolUseBlock): Anthropic.ToolResultBlockParam {
  const { city } = block.input as { city: string };
  const hit = WEATHER[city.toLowerCase()];
  return hit
    ? { type: "tool_result", tool_use_id: block.id, content: hit }
    : {
        type: "tool_result",
        tool_use_id: block.id, // every tool_use gets a result — failures included
        is_error: true, // tell the model it failed, with something it can act on
        content: `No weather data for "${city}". Covered cities: Paris, Tokyo.`,
      };
}

// ── Printing helpers: show shapes, not walls of JSON ──
function blockShape(b: Anthropic.ContentBlock | Anthropic.ContentBlockParam): string {
  switch (b.type) {
    case "text":
      return `text(${JSON.stringify(b.text.slice(0, 60))}${b.text.length > 60 ? "…" : ""})`;
    case "thinking":
      // Thinking is on by default on Haiku 5.5. Display defaults to "omitted": empty text + a signature.
      return `thinking(text: ${b.thinking ? `${b.thinking.length} chars` : "omitted"}, signature: ${b.signature.length} chars)`;
    case "tool_use":
      return `tool_use(id=${b.id}, name=${b.name}, input=${JSON.stringify(b.input)})`;
    case "tool_result":
      return `tool_result(tool_use_id=${b.tool_use_id}${b.is_error ? ", is_error=true" : ""}, content=${JSON.stringify(b.content)})`;
    default:
      return b.type;
  }
}

function printMessages(label: string, messages: Anthropic.MessageParam[]) {
  console.log(`  ${label}: messages = [`);
  for (const m of messages) {
    const blocks = typeof m.content === "string" ? [`"${m.content}"`] : m.content.map(blockShape);
    console.log(`    { role: "${m.role}", content: [ ${blocks.join(",\n                                ")} ] },`);
  }
  console.log("  ]");
}

// ════════════════ Part 1 · the round trip ════════════════
console.log("PART 1 · the round trip\n");
const messages: Anthropic.MessageParam[] = [
  { role: "user", content: "Compare the current weather in Paris, Tokyo and Lima in two sentences." },
];

for (let turn = 1; turn <= MAX_TURNS; turn++) {
  console.log(`── request ${turn} ──`);
  console.log(`  model: ${MODEL} · tools: [${tools.map((t) => t.name).join(", ")}] · tool_choice: auto (default)`);
  printMessages("request", messages);

  const response = await client.messages.create({ model: MODEL, max_tokens: 4096, tools, messages });

  console.log(`── response ${turn} ──  stop_reason: ${response.stop_reason}`);
  for (const b of response.content) console.log(`  · ${blockShape(b)}`);
  console.log();

  // Append the assistant turn EXACTLY as received — thinking blocks and tool_use blocks included.
  messages.push({ role: "assistant", content: response.content });

  if (response.stop_reason === "end_turn") break;
  if (response.stop_reason !== "tool_use") {
    // max_tokens, refusal, pause_turn… each deserves its own handling (Day 3). Here we just stop.
    console.log(`  stopping: stop_reason=${response.stop_reason} is not part of this lab's happy path`);
    break;
  }

  // Run EVERY call, then return ALL results in ONE user message.
  const calls = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  console.log(`  ↳ harness runs ${calls.length} tool call(s) locally and answers them in 1 user message\n`);
  messages.push({ role: "user", content: calls.map(runTool) });
}

// ════════════════ Part 2 · forced tool_choice across models ════════════════
console.log("PART 2 · tool_choice { type: \"tool\", name: \"get_weather\" } on two models\n");
const forced = {
  max_tokens: 1024,
  tools,
  tool_choice: { type: "tool", name: "get_weather" } as const,
  messages: [{ role: "user", content: "What's the weather in Paris?" }] as Anthropic.MessageParam[],
};

for (const model of ["claude-haiku-5-5", "claude-opus-5-5"]) {
  try {
    const r = await client.messages.create({ ...forced, model });
    // Haiku 5.5 accepts forced tool use; the response starts directly with the tool call (no thinking block).
    console.log(`  ${model}: accepted · stop_reason=${r.stop_reason} · blocks=[${r.content.map((b) => b.type).join(", ")}]`);
  } catch (err) {
    if (err instanceof Anthropic.BadRequestError) {
      // A 400 is a permanent error: the REQUEST is wrong for this model. Retrying can't fix it.
      console.log(`  ${model}: 400 BadRequestError → ${err.message}`);
    } else {
      throw err;
    }
  }
}

console.log(
  "\nTakeaway: on models that reject forced tool use, send tool_choice auto + name the tool in the prompt" +
    "\n+ strict: true on the tool — and CHECK that a tool_use came back. If you only wanted JSON, use output_config.format.",
);
