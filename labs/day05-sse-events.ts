/**
 * Lab 05 · Every streaming event, in order
 *
 * A streamed Messages API response is a sequence of server-sent events:
 *
 *   message_start
 *     content_block_start  (index 0)  → content_block_delta × N → content_block_stop (index 0)
 *     content_block_start  (index 1)  → content_block_delta × N → content_block_stop (index 1)
 *     …one start/delta…/stop group PER CONTENT BLOCK…
 *   message_delta   ← carries stop_reason and the cumulative output usage
 *   message_stop    ← the ONLY terminal event
 *
 * The request below is built to produce several blocks: (maybe) a summarized thinking block,
 * a short text block, and tool_use blocks whose inputs arrive as partial JSON fragments
 * (input_json_delta). We log every event, collapse runs of deltas, and count each type.
 *
 * We never run the tool here — the point is the stream itself.
 *
 * Run from the app, or: npx tsx labs/day05-sse-events.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();

const tools: Anthropic.Tool[] = [
  {
    name: "get_weather",
    description: "Get the current weather for ONE city. For several cities, call it once per city in the same turn.",
    // Stream tool inputs as they are generated instead of in one burst at the end.
    // Trade-off: the server no longer validates them, so a real harness validates each
    // parsed input against the schema before running the tool.
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: { city: { type: "string" } },
      required: ["city"],
    },
  },
];

const stream = client.messages.stream({
  model: "claude-haiku-5-5",
  max_tokens: 4096,
  // Adaptive thinking is on by default on Haiku 5.5; display defaults to "omitted" (empty text).
  // "summarized" makes the thinking block's deltas visible. The model may still skip thinking
  // on an easy request — then there is simply no thinking block.
  thinking: { type: "adaptive", display: "summarized" },
  tools,
  messages: [
    {
      role: "user",
      content: "First tell me in one short sentence what you are about to do. Then get the weather for Paris and for Tokyo.",
    },
  ],
});

// ── Event log ──
const counts = new Map<string, number>();
const bump = (k: string) => counts.set(k, (counts.get(k) ?? 0) + 1);
let n = 0; // global event counter
let run: { key: string; count: number; sample: string } | null = null; // collapses consecutive deltas
const partialJson = new Map<number, string>(); // tool input fragments, accumulated per block index
let stopReason: string | null = null;

function flushRun() {
  if (!run) return;
  console.log(`        ${run.key} ×${run.count}   e.g. ${JSON.stringify(run.sample.slice(0, 50))}`);
  run = null;
}

for await (const event of stream) {
  n++;
  bump(event.type);
  switch (event.type) {
    case "message_start":
      console.log(`#${n} message_start          id=${event.message.id} · input_tokens=${event.message.usage.input_tokens}`);
      break;
    case "content_block_start":
      flushRun();
      console.log(`#${n} content_block_start    index=${event.index} · block type=${event.content_block.type}`);
      break;
    case "content_block_delta": {
      const d = event.delta;
      const sample =
        d.type === "text_delta" ? d.text
        : d.type === "thinking_delta" ? d.thinking
        : d.type === "input_json_delta" ? d.partial_json
        : d.type === "signature_delta" ? "(opaque signature)"
        : "";
      if (d.type === "input_json_delta") {
        // Each fragment is NOT valid JSON on its own. Accumulate; parse only when the block stops.
        partialJson.set(event.index, (partialJson.get(event.index) ?? "") + d.partial_json);
      }
      const key = `content_block_delta[${event.index}] ${d.type}`;
      if (run && run.key === key) run.count++;
      else {
        flushRun();
        run = { key, count: 1, sample };
      }
      break;
    }
    case "content_block_stop": {
      flushRun();
      const json = partialJson.get(event.index);
      // Closes ONE block — the message is NOT over.
      console.log(`#${n} content_block_stop     index=${event.index}${json !== undefined ? ` · accumulated input = ${json}` : ""}`);
      break;
    }
    case "message_delta":
      flushRun();
      stopReason = event.delta.stop_reason;
      console.log(`#${n} message_delta          stop_reason=${event.delta.stop_reason} · output_tokens=${event.usage.output_tokens} (cumulative)`);
      break;
    case "message_stop":
      console.log(`#${n} message_stop           ← terminal: the response is complete`);
      break;
  }
}

// finalMessage() gives the fully assembled Message (no need to rebuild it from events).
const final = await stream.finalMessage();

console.log("\n── Counts ──");
console.table(Object.fromEntries(counts));
console.log(`blocks in finalMessage().content: ${final.content.length} → [${final.content.map((b) => b.type).join(", ")}]`);
console.log(`content_block_start = ${counts.get("content_block_start") ?? 0} · content_block_stop = ${counts.get("content_block_stop") ?? 0} · message_stop = ${counts.get("message_stop") ?? 0}`);
console.log(`stop_reason (from message_delta): ${stopReason}`);

// What a UI that treated the FIRST content_block_stop as "done" would have shown:
const first = final.content[0];
console.log(
  `\nIf you had stopped at the first content_block_stop you would have kept only block 0 (${first?.type ?? "none"})` +
    ` and never seen stop_reason — ${final.content.length - 1} block(s) lost.`,
);
