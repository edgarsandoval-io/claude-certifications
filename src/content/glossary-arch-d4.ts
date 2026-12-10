import type { GlossaryEntry } from "../components/terms";

/** Architect path · Domain 4 (days 14–17): terms the shared glossary does not cover. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "False positive",
    aliases: ["false positives", "false-positive", "false positive rate"],
    def: "A finding that turns out not to be a real problem: the reviewer flagged it and the developer dismissed it. Many false positives make people stop reading the accurate findings too.",
    example: "A review bot flags a variable named `tmp` as an issue. Nothing is wrong with the code.",
  },
  {
    term: "Explicit criteria",
    aliases: ["explicit criterion", "categorical criteria", "specific categorical criteria"],
    def: "Instructions that name which categories of issue to report and which to skip, instead of asking for general caution.",
    example: "Report: bugs, security. Skip: style, naming, patterns the codebase uses on purpose.",
    versus: "\"Be conservative\" or \"high confidence only\" name no category, so they filter nothing.",
  },
  {
    term: "Severity criteria",
    aliases: ["severity"],
    def: "A written definition of each severity level, each with a concrete code example, so the same issue gets the same label on every run.",
    example: "critical = data loss or a security hole, e.g. SQL built by concatenating user input.",
  },
  {
    term: "Semantic error",
    aliases: ["semantic errors", "semantic validation errors", "semantic validation"],
    def: "Output that is valid JSON and matches the schema, but whose content is wrong.",
    example: "Line items that don't add up to the total; the shipping address in the billing_address field.",
    versus: "A syntax error (malformed JSON, a missing field) is what tool use with a strict schema eliminates.",
  },
  {
    term: "Forced tool selection",
    aliases: ["forced tool"],
    def: "Setting `tool_choice` to `{\"type\": \"tool\", \"name\": \"…\"}` so the model must call that one named tool.",
    example: "Force `extract_metadata` on the first request so it runs before any enrichment tool.",
    versus: "`\"any\"` also guarantees a call, but lets the model choose which tool.",
  },
  {
    term: "Nullable field",
    aliases: ["nullable", "nullable fields"],
    def: "A schema field whose value is allowed to be `null`. It lets the model say \"the document does not state this\" instead of inventing a value.",
    example: "`due_date: string | null`. An invoice with no due date returns `null`.",
  },
  {
    term: "\"other\" + detail",
    aliases: ["other + detail", "\"other\"", "enum with \"other\""],
    def: "An enum that includes the value `\"other\"`, paired with a free-text detail field. New kinds of input keep their real name instead of being forced into an existing category.",
    example: "payment_method: \"other\", payment_method_detail: \"USDC\".",
  },
  {
    term: "Format normalization",
    aliases: ["normalization rules", "format normalization rules"],
    def: "Prompt rules that say how differently written source values must be written in the output.",
    example: "\"Dates as YYYY-MM-DD; amounts as plain numbers\" turns `3 March 2026` and `€1.250,00` into `2026-03-03` and `1250`.",
  },
  {
    term: "Pydantic",
    def: "A Python library that validates data against a model you declare (field types and custom rules) and reports exactly which field failed and why. The Architect guide names it for validating extractions.",
    example: "A validator that rejects an invoice whose line items don't sum to its total.",
  },
  {
    term: "Retry-with-error-feedback",
    aliases: ["retry with error feedback"],
    def: "After a validation failure, a follow-up request that includes the original document, the failed extraction and the specific validation errors, so the model can correct exactly what failed.",
    example: "\"invoice_date: expected YYYY-MM-DD, got 03/04/2026.\"",
    versus: "Sending the same request again gives the model no new information.",
  },
  {
    term: "calculated_total",
    aliases: ["stated_total"],
    def: "A pair of fields for self-correction: `stated_total` is the total as the document prints it, `calculated_total` is the model's own sum of the line items. Code compares them to flag a discrepancy.",
    example: "stated_total 1210, calculated_total 1180 → flagged.",
  },
  {
    term: "conflict_detected",
    def: "A boolean field the model sets to true when the source document is inconsistent with itself. The record goes to review instead of one value being chosen silently.",
    example: "An invoice that prints two different totals.",
  },
  {
    term: "detected_pattern",
    def: "A field on each review finding that names the code construct that triggered it. Grouping dismissed findings by this field shows which constructs cause false positives.",
    example: "detected_pattern: \"empty catch block\" appears in 40% of dismissed findings.",
  },
  {
    term: "Feedback loop",
    def: "Using what happens to past outputs (here: which findings developers dismiss) as data to improve the prompt that produced them.",
    example: "Dismissals grouped by `detected_pattern` show which review rule to rewrite.",
  },
  {
    term: "Blocking workflow",
    aliases: ["blocking", "pre-merge check"],
    def: "A workflow in which a person or a process waits for the result before continuing.",
    example: "A pre-merge check: the developer cannot merge until it finishes.",
    versus: "A latency-tolerant workload (an overnight report) has nobody waiting, so it can go to a batch.",
  },
  {
    term: "SLA",
    aliases: ["service-level agreement", "latency sla"],
    def: "Service-level agreement: a promise about a service, usually with a number attached, such as a maximum time until a result is delivered.",
    example: "\"Every uploaded document is extracted within 30 hours.\"",
  },
  {
    term: "Submission window",
    aliases: ["submission frequency"],
    def: "How often you send a new batch. A document that arrives just after a submission waits one full window before it is even sent.",
    example: "4-hour windows + up to 24 h of processing = 28 h worst case.",
  },
  {
    term: "Self-review",
    def: "Asking the same session that produced an output to check it. The reasoning that led to the output is still in context, so the session tends not to question its own decisions.",
    versus: "An independent review instance starts without that reasoning.",
  },
  {
    term: "Multi-pass review",
    aliases: ["per-file passes", "integration pass"],
    def: "Splitting a large review into focused passes: one per file for local issues, plus a separate integration pass that looks only at what crosses files, such as data flow.",
    example: "14 files → 14 per-file calls + 1 integration call.",
  },
  {
    term: "Attention dilution",
    def: "The drop in review quality when one pass must cover too much: some parts get detailed feedback, others a glance, and similar code gets contradictory verdicts.",
    versus: "A larger context window gives more room, not more attention per file.",
  },
];
