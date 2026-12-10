/**
 * Architect path · Domain 2 (Tool Design & MCP Integration) — figures for days 6–8.
 * Three static figures: each answers one question at a glance, no controls.
 */
import "./arch-d2.css";

// ── Day 6 · overlapping tools → renamed and split ─────────────────────
const AFTER = [
  { name: "extract_web_results", io: "web search results → relevant passages, each with its URL" },
  { name: "extract_data_points", io: "one document → figures and dates, each with a page number" },
  { name: "summarize_content", io: "one document → a short summary" },
  { name: "verify_claim_against_source", io: "a claim + a source → supported, contradicted or not found" },
];

export function ToolSplit() {
  return (
    <div>
      <p className="visual-title">Two tools the model can't tell apart become four that each do <em>one named job</em>.</p>
      <div className="ad2-split">
        <div className="ad2-col">
          <div className="ad2-tag bad">Before · overlapping</div>
          <div className="ad2-card">
            <code>analyze_content</code>
            <span className="ad2-quote">"Analyzes content and returns key information."</span>
          </div>
          <div className="ad2-card">
            <code>analyze_document</code>
            <span className="ad2-quote">"Analyzes a document and returns key information."</span>
          </div>
          <div className="ad2-ask">A web page arrives. Which tool? The definitions don't say, so the model guesses.</div>
        </div>
        <div className="ad2-arrow">
          <span>
            <b>→</b>rename
            <br />+ split
          </span>
        </div>
        <div className="ad2-col">
          <div className="ad2-tag good">After · one purpose each, with input → output</div>
          {AFTER.map((t) => (
            <div className="ad2-card" key={t.name}>
              <code>{t.name}</code>
              <span className="ad2-io">{t.io}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="ad2-note">
        <b>Rename</b> when a tool is narrower than its name. <b>Split</b> when one tool does several jobs.
      </p>
    </div>
  );
}

// ── Day 7 · error categories and what the agent does with each ─────────
const ERRS = [
  { cat: "transient", ex: "Timeout, service unavailable", retry: true, next: "Try the same call again" },
  { cat: "validation", ex: "Invalid input: a malformed order ID", retry: false, next: "Correct the input, then call" },
  { cat: "business", ex: "Policy violation: refund above the limit", retry: false, next: "Explain it to the customer, or escalate" },
  { cat: "permission", ex: "The caller may not access this record", retry: false, next: "Stop; escalate or take another route" },
];

export function ErrorCategories() {
  return (
    <div>
      <p className="visual-title">Four kinds of tool failure. <em>The category and the retry flag tell the agent what to do next.</em></p>
      <div className="ad2-table errs">
        <div className="th">Category</div>
        <div className="th">Example</div>
        <div className="th">isRetryable</div>
        <div className="th">The agent's next move</div>
        {ERRS.map((e) => (
          <div className="tr" key={e.cat}>
            <div><b>{e.cat}</b></div>
            <div>{e.ex}</div>
            <div className={e.retry ? "yes" : "no"}>{e.retry ? "true" : "false"}</div>
            <div>{e.next}</div>
          </div>
        ))}
        <div className="tr ok">
          <div><b>not an error</b></div>
          <div>The query ran and matched nothing</div>
          <div>no isError</div>
          <div>Report "no matches" as the answer</div>
        </div>
      </div>
      <p className="ad2-note">A uniform <b>"Operation failed"</b> collapses the four error rows into one, and the agent can only guess.</p>
    </div>
  );
}

// ── Day 8 · which built-in tool for which job ──────────────────────────
const TOOLS = [
  { need: "Find files by name or extension", tool: "Glob", ex: "**/*.test.tsx" },
  { need: "Find where some text appears inside files", tool: "Grep", ex: "every caller of processRefund(" },
  { need: "Load one whole file", tool: "Read", ex: "src/billing/refunds.ts" },
  { need: "Change one spot in a file", tool: "Edit", ex: "the text to replace must match exactly once" },
  { need: "Create a file, or rewrite all of it", tool: "Write", ex: "the fallback when Edit finds no unique match" },
  { need: "Run a command", tool: "Bash", ex: "tests, git, a build" },
];

export function BuiltinChooser() {
  return (
    <div>
      <p className="visual-title">Start from what you need. <em>Each built-in tool does one job.</em></p>
      <div className="ad2-table tools">
        <div className="th">You need to…</div>
        <div className="th">Tool</div>
        <div className="th">Example</div>
        {TOOLS.map((t) => (
          <div className="tr" key={t.tool}>
            <div>{t.need}</div>
            <div className="tool">{t.tool}</div>
            <div>{t.ex}</div>
          </div>
        ))}
      </div>
      <p className="ad2-note"><b>Glob</b> looks at paths and never opens a file. <b>Grep</b> looks inside files.</p>
    </div>
  );
}

export const registry = {
  "arch-tool-split": { C: ToolSplit, caption: "When two tools overlap, change the tools: rename the vague one and split the generic one." },
  "arch-error-categories": { C: ErrorCategories, caption: "A structured error names its category and says whether a retry can help; an empty result is a successful answer." },
  "arch-builtin-chooser": { C: BuiltinChooser, caption: "Glob finds files by path, Grep searches their contents, Edit needs a unique match, and Read plus Write is the fallback." },
};
