/**
 * Lab 13 · Grounded answers with an honest "not found"
 *
 * A short policy goes in as a plain-text DOCUMENT block with citations enabled. The system prompt
 * gives the model an explicit way out (reply exactly NOT_FOUND). Then CODE decides the verdict:
 *   GROUNDED     → the answer carries citations (valid pointers into the document, by construction)
 *   NOT FOUND    → the model used the sentinel
 *   UNSUPPORTED  → a factual-looking answer with ZERO citations: never show it as grounded
 *
 * Run from the app, or: npx tsx labs/day13-grounded-citations.ts
 */
import Anthropic from "@anthropic-ai/sdk";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const TRY_STRUCTURED = false; // ← set true to see citations + output_config.format rejected with a 400

const client = new Anthropic();

// Plain-text documents are chunked into SENTENCES: the smallest unit Claude can cite.
const POLICY = [
  "Kestrel Labs travel and expense policy, revision 2026-09.",
  "Meals on business trips are reimbursed up to 60 EUR per day.",
  "Alcohol is never reimbursed.",
  "Economy class is required for flights shorter than 6 hours.",
  "Business class is allowed for flights of 6 hours or longer, with written manager approval.",
  "Hotels must be booked through the internal travel portal.",
  "Receipts must be submitted within 30 days of the end of the trip.",
].join(" ");

const SYSTEM =
  "You answer employee questions using only the supplied policy document. " +
  "If the document does not contain the answer, reply with exactly: NOT_FOUND. " +
  "Do not use outside knowledge and do not guess.";

const QUESTIONS = [
  "I have a 13-hour flight to Singapore next month. Can I fly business class?", // answerable
  "What is the daily allowance for taxis?", // not in the document
];

function documentBlock(): Anthropic.DocumentBlockParam {
  return {
    type: "document",
    source: { type: "text", media_type: "text/plain", data: POLICY },
    title: "Travel and expense policy",
    citations: { enabled: true }, // on EVERY document in the request, or on none
  };
}

for (const [i, question] of QUESTIONS.entries()) {
  console.log(`\n━━ Q${i + 1}: ${question}`);
  const res = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 2048,
    system: SYSTEM,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: [documentBlock(), { type: "text", text: question }] }],
  });

  // Deterministic stops first: a refused or truncated answer is neither grounded nor "not found".
  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") {
    console.log(`  verdict: STOPPED (${res.stop_reason}) — handle it, don't show it as an answer`);
    continue;
  }

  // The answer arrives as several text blocks; only the grounded ones carry citations.
  const textBlocks = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text");
  const answer = textBlocks.map((b) => b.text).join("").trim();
  const citations = textBlocks.flatMap((b) => b.citations ?? []);

  console.log(`  answer: ${answer}`);
  console.log(`  text blocks: ${textBlocks.length} · citations: ${citations.length}`);
  for (const c of citations) {
    // cited_text is extracted by the API from YOUR document, not written by the model.
    const where = c.type === "char_location" ? ` [chars ${c.start_char_index}–${c.end_char_index}]` : "";
    console.log(`    ↳ "${c.cited_text.trim()}"${where}`);
  }

  // The verdict comes from code: the sentinel or the citation count, not the model's tone.
  // Tolerant sentinel match (a trailing period shouldn't flip the verdict). That's defensive parsing.
  const isNotFound = /^NOT_FOUND\.?$/.test(answer);
  const verdict =
    isNotFound
      ? "NOT FOUND — the document doesn't answer this; say so to the user"
      : citations.length > 0
        ? "GROUNDED — every cited passage is checkable"
        : "UNSUPPORTED — an answer with no citations; don't present it as grounded";
  console.log(`  verdict: ${verdict}`);
}

if (TRY_STRUCTURED) {
  console.log("\n━━ Citations + structured outputs in the same request:");
  try {
    await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 1024,
      system: SYSTEM,
      output_config: {
        format: {
          type: "json_schema",
          schema: { type: "object", properties: { answer: { type: "string" } }, required: ["answer"], additionalProperties: false },
        },
      },
      messages: [{ role: "user", content: [documentBlock(), { type: "text", text: QUESTIONS[0] }] }],
    });
    console.log("  unexpectedly accepted");
  } catch (err) {
    // A permanent request error: fix the request, never retry it.
    if (err instanceof Anthropic.BadRequestError) console.log(`  400 BadRequestError: ${err.message}`);
    else throw err;
  }
}
