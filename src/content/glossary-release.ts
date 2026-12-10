import type { GlossaryEntry } from "../components/terms";

/** Terms from the day 10 release-planning concept that the other glossaries do not cover. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Baseline",
    def: "The measured results of what you run today: the pinned model's eval scores, token counts and latency. Every change is judged against it.",
    example: "The length check passes 98% on the baseline and 71% on the new model: that check regressed.",
    versus: "The candidate is the thing being tested against the baseline.",
  },
  {
    term: "Candidate",
    aliases: ["candidate model"],
    def: "The model (or prompt version) you are considering switching to. It runs the same eval cases as the baseline before it gets any traffic.",
    example: "`claude-sonnet-5-5` is the candidate while production stays pinned to `claude-sonnet-4-6`.",
  },
  {
    term: "Smoke test",
    aliases: ["smoke tests"],
    def: "One quick request to check that something works at all. It shows the request is accepted; it says nothing about quality across your cases.",
    example: "A smoke test finds a parameter that now returns `400`. It does not find replies that got twice as long.",
    versus: "A regression eval runs a fixed set of cases and compares the results with the baseline.",
  },
  {
    term: "Rollback",
    aliases: ["roll back"],
    def: "A prepared way back to the previous working setup. For a model upgrade: the old model ID together with the prompt version that was tuned for it.",
    example: "One config change restores the old ID and prompt version when the new model misbehaves in production.",
  },
];
