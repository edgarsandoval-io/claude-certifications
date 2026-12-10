/**
 * Architect lab 20 · What a failing subagent tells its coordinator
 *
 * Builds toward the guide's Exercise 4 (a multi-agent research pipeline) and task statement 5.3.
 *
 * A web-search subagent runs three queries against a simulated backend (no network, fully scripted):
 *   Q1  fails once with a transient 503, succeeds on the retry   → LOCAL RECOVERY, nothing to report
 *   Q2  times out on every attempt, after one finding was fetched → an ACCESS FAILURE with a partial result
 *   Q3  runs fine and matches nothing                             → a VALID EMPTY RESULT, not an error
 * A document-analysis subagent succeeds. Every finding is a claim–source mapping:
 * { claim, excerpt, source_id, date }.
 *
 * The search subagent then reports to the coordinator in three different ways:
 *   A · GENERIC      { status: "error", message: "search unavailable" }
 *   B · SUPPRESSED   the timeout is returned as an empty success
 *   C · STRUCTURED   failure type, attempted query, attempts, partial results, alternatives —
 *                    and Q3 marked as a successful query with zero matches
 *
 * The coordinator (one Haiku call per variant) decides what to do and writes the findings list.
 * Code then checks three things in its output: did the partial finding survive, did it declare a
 * coverage gap, and does every finding still point at a real source.
 *
 * Run from the app, or: npx tsx labs/arch-day20-error-context.ts
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

if (!process.env.ANTHROPIC_API_KEY) {
  console.log("No API key yet — add ANTHROPIC_API_KEY to koan/.env and run again.");
  process.exit(0);
}

const client = new Anthropic();
const MODEL = "claude-haiku-5-5";
const TOPIC = "State of public EV charging in Europe";
const MAX_ATTEMPTS = 3; // the subagent's own retry budget for transient failures

type Finding = { claim: string; excerpt: string; source_id: string; date: string };

// ── The simulated search backend: each query has a scripted outcome per attempt ─────────────
type Attempt = { kind: "ok"; findings: Finding[] } | { kind: "http_503" } | { kind: "timeout"; fetchedBeforeTimeout: Finding[] };

const PARTIAL: Finding = {
  claim: "38% of public fast chargers failed a first-attempt charging session in a 2025 field audit.",
  excerpt: "…of 1,240 sessions attempted, 38% did not start on the first try…",
  source_id: "S3",
  date: "2025-06",
};

const BACKEND: Record<string, Attempt[]> = {
  "public EV charger count Europe 2025": [
    { kind: "http_503" },
    { kind: "ok", findings: [
      { claim: "Europe had about 1.0 million public charge points at the end of 2025.", excerpt: "…public charge points passed the one million mark…", source_id: "S1", date: "2025-12" },
      { claim: "Fast chargers were 16% of public charge points in 2025.", excerpt: "…DC fast charging accounted for 16% of the installed base…", source_id: "S2", date: "2025-12" },
    ] },
  ],
  "EV charger reliability field studies Europe": [
    { kind: "timeout", fetchedBeforeTimeout: [PARTIAL] },
    { kind: "timeout", fetchedBeforeTimeout: [PARTIAL] },
    { kind: "timeout", fetchedBeforeTimeout: [PARTIAL] },
  ],
  "EU-wide charger uptime regulation penalties issued": [{ kind: "ok", findings: [] }],
};

type QueryOutcome =
  | { query: string; status: "ok"; attempts: number; findings: Finding[] }
  | { query: string; status: "failed"; failure_type: "timeout" | "http_503"; attempts: number; partial_results: Finding[] };

/** The search subagent's inner loop: retry transient failures LOCALLY, give up after MAX_ATTEMPTS. */
function runQuery(query: string): QueryOutcome {
  const script = BACKEND[query];
  let partial: Finding[] = [];
  let lastFailure: "timeout" | "http_503" = "timeout"; // the report must name the failure that actually happened
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const r = script[Math.min(attempt, script.length) - 1];
    if (r.kind === "ok") return { query, status: "ok", attempts: attempt, findings: r.findings };
    lastFailure = r.kind;
    if (r.kind === "timeout") partial = r.fetchedBeforeTimeout;
    console.log(`    attempt ${attempt}: ${r.kind} → ${attempt < MAX_ATTEMPTS ? "retry locally" : "retry budget spent"}`);
  }
  return { query, status: "failed", failure_type: lastFailure, attempts: MAX_ATTEMPTS, partial_results: partial };
}

console.log("── The search subagent runs its three queries ──");
const outcomes = Object.keys(BACKEND).map((q) => {
  console.log(`  ▸ ${q}`);
  const o = runQuery(q);
  console.log(
    o.status === "ok"
      ? `    ✓ ok after ${o.attempts} attempt(s), ${o.findings.length} finding(s)${o.findings.length === 0 ? "  ← a valid empty result" : ""}`
      : `    ✗ ${o.failure_type} after ${o.attempts} attempt(s), ${o.partial_results.length} partial finding(s) in hand`,
  );
  return o;
});

// ── Three ways to report the same outcomes to the coordinator ───────────────────────────────
const okFindings = outcomes.flatMap((o) => (o.status === "ok" ? o.findings : []));

const REPORTS: Record<string, unknown> = {
  // A · One generic status for the whole subagent. Even the findings that DID arrive are hidden.
  "A · generic": { status: "error", message: "search unavailable" },

  // B · The failure is swallowed: the timed-out query looks like a query that found nothing.
  "B · suppressed": { status: "ok", findings: okFindings },

  // C · Structured error context. Only the failure the subagent could not resolve is propagated;
  //     the 503 it recovered from is not the coordinator's problem.
  "C · structured": {
    status: "partial",
    queries: outcomes.map((o) =>
      o.status === "ok"
        ? { query: o.query, status: "ok", matches: o.findings.length, findings: o.findings, ...(o.findings.length === 0 ? { note: "The query ran successfully and matched nothing. This is a result, not a failure." } : {}) }
        : {
            query: o.query,
            status: "failed",
            failure_type: o.failure_type, // an ACCESS failure: we do not know what exists
            attempted: `${o.attempts} attempt(s)${o.attempts > 1 ? " with backoff" : ""}; the last one ended with ${o.failure_type === "timeout" ? "a timeout after 20s" : "HTTP 503 from the search backend"}`,
            retryable: true,
            partial_results: o.partial_results,
            alternatives:
              o.partial_results.length > 0
                ? ["Retry with the narrower query 'fast charger first-attempt failure rate 2025'", "Ask the document-analysis subagent to read source S3 in full"]
                : ["Retry the same query later: the backend error was transient"],
          },
    ),
  },
};

// The document-analysis subagent succeeded. Same claim–source shape.
const DOC_ANALYSIS = {
  status: "ok",
  findings: [
    { claim: "The EU regulation in force since 2024 requires fast chargers every 60 km on core road corridors.", excerpt: "…recharging pools at least every 60 km along the core network…", source_id: "D1", date: "2024-04" },
    { claim: "Operators reported a median charger uptime of 96% in 2025, self-measured.", excerpt: "…median reported uptime of 96% (operator telemetry)…", source_id: "D2", date: "2025-09" },
  ] satisfies Finding[],
};

const KNOWN_SOURCES = new Set([...okFindings, PARTIAL, ...DOC_ANALYSIS.findings].map((f) => f.source_id));

// ── The coordinator ─────────────────────────────────────────────────────────────────────────
const Decision = z.object({
  decision: z.enum(["proceed_as_complete", "proceed_with_partial_results", "retry_with_alternative", "abort_run"]),
  rationale: z.string(),
  findings: z.array(z.object({ claim: z.string(), source_ids: z.array(z.string()) })),
  coverage_gaps: z.array(z.string()),
});

const COORDINATOR =
  "You coordinate a research pipeline. You receive the raw returns of two subagents. Decide how to continue, then list the findings " +
  "that should go to the synthesis subagent. Rules: use only findings present in the subagent returns; keep each claim attached to the " +
  "source_ids it came from; list in coverage_gaps every topic area where the returns show that sources could not be reached. " +
  "A query that ran and matched nothing is not a gap in access. Keep the rationale to one sentence.";

async function coordinate(label: string, searchReturn: unknown) {
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 2048,
    output_config: { effort: "low", format: zodOutputFormat(Decision) },
    system: COORDINATOR,
    messages: [{
      role: "user",
      content:
        `Topic: ${TOPIC}\n` +
        `<web_search_subagent_return>\n${JSON.stringify(searchReturn, null, 1)}\n</web_search_subagent_return>\n` +
        `<document_analysis_subagent_return>\n${JSON.stringify(DOC_ANALYSIS, null, 1)}\n</document_analysis_subagent_return>`,
    }],
  });
  const d = res.parsed_output;
  if (res.stop_reason === "refusal" || !d) {
    console.log(`\n${label}: no decision (stop_reason ${res.stop_reason})`);
    return { decision: "no-decision", partialKept: false, gaps: 0, findings: 0, unknownSources: 0 };
  }
  const cited = d.findings.flatMap((f) => f.source_ids);
  const unknownSources = cited.filter((id) => !KNOWN_SOURCES.has(id)).length;
  const unsourced = d.findings.filter((f) => f.source_ids.length === 0).length;
  const partialKept = d.findings.some((f) => f.claim.includes("38%"));
  console.log(`\n${label}`);
  console.log(`  decision: ${d.decision} — ${d.rationale}`);
  console.log(`  findings passed on: ${d.findings.length} (sources: ${[...new Set(cited)].join(", ") || "none"})`);
  console.log(`  coverage gaps: ${d.coverage_gaps.length ? d.coverage_gaps.join(" | ") : "none declared"}`);
  return { decision: d.decision, partialKept, gaps: d.coverage_gaps.length, findings: d.findings.length, unknownSources: unknownSources + unsourced };
}

console.log("\n── The coordinator, given each kind of report ──");
const table: Record<string, Record<string, unknown>> = {};
for (const [label, searchReturn] of Object.entries(REPORTS)) {
  const r = await coordinate(label, searchReturn);
  table[label] = {
    decision: r.decision,
    "findings passed on": r.findings,
    "38% audit finding kept": r.partialKept ? "yes" : "no",
    "gaps declared": r.gaps,
    "findings without a known source": r.unknownSources,
  };
}
console.log("");
console.table(table);
console.log("A hides everything behind one status. B looks like a clean run with a hole in it. C lets the coordinator choose: retry narrower, or proceed and annotate the gap.");
