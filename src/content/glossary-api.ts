import type { GlossaryEntry } from "../components/terms";

/** Terms from days 4, 5, 6 and 11 that the main glossary does not cover. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Endpoint",
    aliases: ["one endpoint"],
    def: "One URL of an API that accepts one kind of request. The Messages API has a single endpoint for every conversation: `POST /v1/messages`.",
    example: "Asking a question, sending a tool result and sending an image all go to the same endpoint.",
  },
  {
    term: "Asynchronous",
    aliases: ["asynchronously", "asynchronously at 50% of the price", "async"],
    def: "You submit the work and come back for the result later, instead of holding a connection open until the answer arrives.",
    example: "A Message Batch: send the requests tonight, collect the results when the batch has finished.",
    versus: "A normal (synchronous, realtime) request answers while your code waits.",
  },
  {
    term: "Side effect",
    aliases: ["side effects"],
    def: "Anything your code changes in the outside world while handling a request: charging a card, writing a row, sending an email.",
    example: "A timeout hides whether the charge went through. If the charge is idempotent, retrying cannot charge twice.",
  },
  {
    term: "Change cadence",
    aliases: ["cadence"],
    def: "How often a part of the prompt changes. Parts that change at the same pace belong together, with a cache breakpoint where the pace shifts.",
    example: "Tools and system prompt: never. A customer's policy: a few times a day. The question: every request.",
  },
  {
    term: "Write premium",
    aliases: ["the write premium"],
    def: "The extra you pay to put a prefix in the cache: a cache write costs 1.25× the base input price for a 5-minute entry, 2× for a 1-hour entry.",
    example: "Worth paying once if later requests read the entry at about 0.1×. Wasted if nothing ever reads it.",
  },
  {
    term: "Break-even",
    def: "The number of requests after which caching has paid for its write premium.",
    example: "5-minute entry: 2 requests (1.25 + 0.1 < 2). 1-hour entry: 3 requests (2 + 0.2 < 3).",
  },
  {
    term: "Trade-off lever",
    aliases: ["trade-offs", "trade-off"],
    def: "A cost saving that changes what the model sees or does — lower effort, a shorter prompt, a smaller tier — so quality may move. Use it last, and only with an eval.",
    example: "Lowering effort on a simple route after an eval sweep shows quality holds.",
    versus: "**Free wins** (caching, batching) cut cost while the model sees and does exactly the same.",
  },
  {
    term: "Long turns",
    aliases: ["long turn"],
    def: "A caching trap: a breakpoint looks back at most ~20 content blocks for an earlier cache entry. A turn that appends more blocks than that needs an intermediate breakpoint.",
    example: "An agent turn with dozens of tool calls and results between two breakpoints.",
  },
];
