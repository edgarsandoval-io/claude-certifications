/** Architect path · Domain 3 figures (days 10–13). */
import { useState } from "react";
import "./arch-d3.css";

// ── Day 11 · a directory CLAUDE.md is bound to one folder; a glob rule follows the file type ──
type Mode = "dir" | "glob";

const FILES: { path: string; test: boolean; dir: boolean }[] = [
  { path: "src/components/Button.tsx", test: false, dir: true },
  { path: "src/components/Button.test.tsx", test: true, dir: true },
  { path: "src/api/orders.ts", test: false, dir: false },
  { path: "src/api/orders.test.ts", test: true, dir: false },
  { path: "src/db/user.ts", test: false, dir: false },
  { path: "src/db/user.test.ts", test: true, dir: false },
];

const MODES: Record<Mode, { label: string; file: string; body: string; verdict: string }> = {
  dir: {
    label: "CLAUDE.md in one directory",
    file: "src/components/CLAUDE.md",
    body: "# Testing conventions\n- one behavior per test\n- use the shared fixtures",
    verdict: "Covers 1 of 3 test files, and also loads for Button.tsx, where it is noise. Reaching the other tests means copying the file into every directory.",
  },
  glob: {
    label: "Rule file with a glob",
    file: ".claude/rules/testing.md",
    body: "---\npaths: [\"**/*.test.*\"]\n---\n# Testing conventions\n- one behavior per test\n- use the shared fixtures",
    verdict: "Covers 3 of 3 test files wherever they live, and stays out of context while Claude edits anything else.",
  },
};

function RuleScope() {
  const [mode, setMode] = useState<Mode>("dir");
  const m = MODES[mode];
  return (
    <div className="rs">
      <p className="visual-title">
        Test files sit next to the code they test. <em>Which files receive the testing conventions?</em>
      </p>
      <div className="controls">
        <span className="rs-try">Where the conventions live:</span>
        <div className="seg" role="tablist">
          {(Object.keys(MODES) as Mode[]).map((k) => (
            <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>
              {MODES[k].label}
            </button>
          ))}
        </div>
      </div>
      <div className="rs-grid">
        <div className="rs-card rs-dashed">
          <div className="rs-tag">The file you write</div>
          <code className="rs-path">{m.file}</code>
          <pre className="rs-code">{m.body}</pre>
        </div>
        <div className="rs-card">
          <div className="rs-tag">Claude edits this file → are the conventions in context?</div>
          <ul className="rs-files">
            {FILES.map((f) => {
              const loaded = mode === "dir" ? f.dir : f.test;
              const wanted = f.test;
              const cls = loaded ? (wanted ? "ok" : "noise") : wanted ? "miss" : "quiet";
              const note = loaded ? (wanted ? "loaded" : "loaded, not needed") : wanted ? "missing" : "not loaded";
              return (
                <li key={f.path} className={cls}>
                  <code>{f.path}</code>
                  <span>{note}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className={`rs-verdict ${mode}`}>{m.verdict}</p>
    </div>
  );
}

// ── Day 12 · plan first or just edit: the task's traits decide ──
const TRAITS: { q: string; plan: string; direct: string }[] = [
  { q: "How many files?", plan: "Many (a migration across 45+ files)", direct: "One or two" },
  { q: "How many valid approaches?", plan: "Several, with different tradeoffs", direct: "One obvious change" },
  { q: "Any architectural decision?", plan: "Yes: service boundaries, infrastructure", direct: "No" },
  { q: "Do you already understand the code?", plan: "Not yet: it must be explored first", direct: "Yes: a clear stack trace points at the line" },
];

function PlanOrDirect() {
  return (
    <div className="pd">
      <p className="visual-title">
        Plan first, or just make the change? <em>Four questions about the task decide.</em>
      </p>
      <div className="pd-table">
        <div className="pd-th" />
        <div className="pd-th pd-plan">Plan mode: explore and design, no edits yet</div>
        <div className="pd-th pd-direct">Direct execution: edit now</div>
        {TRAITS.map((t) => (
          <div className="pd-tr" key={t.q}>
            <div className="pd-q">{t.q}</div>
            <div>{t.plan}</div>
            <div>{t.direct}</div>
          </div>
        ))}
        <div className="pd-tr pd-foot">
          <div className="pd-q">What a wrong pick costs</div>
          <div>Skipping the plan here: rework when a dependency turns up late</div>
          <div>Planning here: an extra round trip for a change you could describe in a sentence</div>
        </div>
      </div>
      <p className="pd-note">Often both, in order: plan mode to investigate and decide, then direct execution to implement the approved plan.</p>
    </div>
  );
}

export const registry = {
  "rule-scope": { C: RuleScope, caption: "A directory CLAUDE.md is bound to one folder; a glob rule follows the file type across the codebase." },
  "plan-or-direct": { C: PlanOrDirect, caption: "Scale, open choices and unfamiliar code call for a plan; a small, understood change does not." },
};
