import type { GlossaryEntry } from "../components/terms";

/** Terms from days 1, 12 and 13 that the main glossary does not cover. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Corpus",
    def: "The whole set of documents your application answers questions from.",
    example: "An 80-page product manual, or millions of support articles.",
  },
  {
    term: "Index",
    aliases: ["search index"],
    def: "Two unrelated things share this name. In retrieval, a searchable copy of the corpus: you query it for the few passages relevant to a question and update it on its own schedule, separately from the prompt. In a streamed response, `index` is the position number of a content block; every start, delta and stop event for that block carries it.",
    example: "The documents change daily: you update the index, and the prompt stays the same.",
    versus: "With **full context** there is no index: the whole corpus is in the prompt.",
  },
];
