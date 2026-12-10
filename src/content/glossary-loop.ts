import type { GlossaryEntry } from "../components/terms";

/** Days 2–3 terms that the main glossary doesn't cover. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Async generator",
    aliases: ["async generators"],
    def: "A function that hands you values one at a time, as they become available, instead of all at once at the end. `query()` returns one, so you see each message while the run is still going.",
    example: "`for await (const message of query({ prompt })) { … }` runs the loop body once per message.",
  },
  {
    term: "cwd",
    aliases: ["working directory", "working dirs"],
    def: "The working directory: the folder the agent runs in. The harness executes tools there, and modes like `acceptEdits` auto-approve file edits inside it.",
    example: "`cwd: \"/repos/shop\"` makes the agent read and edit files of that project.",
  },
];
