/**
 * Architect path · Domain 4 (Prompt Engineering & Structured Output) figures.
 * Each answers one question, stated in its title, and reads without touching a control.
 */
import { useState } from "react";
import "./arch-d4.css";

// ── Day 15 · what a schema lets the model say when the document is silent ─────────────
type FieldDesign = "required" | "nullable";

function NullableField() {
  const [design, setDesign] = useState<FieldDesign>("required");
  const rigid = design === "required";
  return (
    <div className="ad4">
      <p className="visual-title">
        The document states no due date and an unlisted payment method. <em>What can the schema return?</em>
      </p>
      <div className="ad4-pick">
        <span className="ad4-pick-label">Try it — design the two fields as:</span>
        <div className="seg">
          <button className={rigid ? "on" : ""} onClick={() => setDesign("required")} aria-pressed={rigid}>required, closed</button>
          <button className={!rigid ? "on" : ""} onClick={() => setDesign("nullable")} aria-pressed={!rigid}>nullable, with “other”</button>
        </div>
      </div>
      <div className="ad4-three">
        <div className="ad4-box">
          <span className="ad4-head">Source document</span>
          <p className="ad4-doc">“Invoice NW-2291, dated 3 March 2026. Total €1,250. Thanks for settling it in <b>USDC</b>.”</p>
          <span className="ad4-note">No due date anywhere.</span>
        </div>
        <div className="ad4-box">
          <span className="ad4-head">Schema</span>
          {rigid ? (
            <pre className="ad4-code">{`due_date: string
payment_method:
  card | bank_transfer | cash`}</pre>
          ) : (
            <pre className="ad4-code">{`due_date: string | null
payment_method:
  card | bank_transfer | cash
  | other | unclear
payment_method_detail:
  string | null`}</pre>
          )}
        </div>
        <div className={`ad4-box ${rigid ? "bad" : "good"}`}>
          <span className="ad4-head">Extraction (schema-valid either way)</span>
          {rigid ? (
            <pre className="ad4-code">{`due_date: "2026-04-02"
payment_method: "bank_transfer"`}</pre>
          ) : (
            <pre className="ad4-code">{`due_date: null
payment_method: "other"
payment_method_detail: "USDC"`}</pre>
          )}
          <span className="ad4-note">{rigid ? "Both values are invented." : "Both values are true."}</span>
        </div>
      </div>
      <p className={`ad4-say ${rigid ? "bad" : "good"}`}>
        {rigid
          ? "A required string cannot be empty-handed and a closed list has no exit, so the model must put something there. The schema forced the fabrication."
          : "null means “the document does not say”. “other” plus a detail string keeps the real value. Nothing has to be invented."}
      </p>
    </div>
  );
}

// ── Day 17 · submission window + 24 h of processing, against an SLA ─────────────
const WINDOWS = [4, 6, 8, 24] as const;
const PROCESSING = 24;
const SLA = 30;
const SCALE = 48; // hours shown on the bar

function SlaWindow() {
  const [w, setW] = useState<(typeof WINDOWS)[number]>(4);
  const worst = w + PROCESSING;
  const ok = worst <= SLA;
  const pc = (h: number) => `${(h / SCALE) * 100}%`;
  return (
    <div className="ad4">
      <p className="visual-title">
        Results are promised within <em>{SLA} hours</em> of a document arriving. A batch can take up to {PROCESSING} hours. <em>How often must you submit?</em>
      </p>
      <div className="ad4-pick">
        <span className="ad4-pick-label">Try it — submit a batch every:</span>
        <div className="seg">
          {WINDOWS.map((x) => (
            <button key={x} className={x === w ? "on" : ""} onClick={() => setW(x)} aria-pressed={x === w}>{x} h</button>
          ))}
        </div>
      </div>
      <div className="ad4-track">
        <div className="ad4-bar">
          <div className="ad4-seg wait" style={{ width: pc(w) }}><span>{w >= 8 ? `waits ${w} h` : `${w} h`}</span></div>
          <div className="ad4-seg proc" style={{ width: pc(PROCESSING) }}><span>processing, up to {PROCESSING} h</span></div>
        </div>
        <div className="ad4-sla" style={{ left: pc(SLA) }}><span>SLA {SLA} h</span></div>
        <div className="ad4-axis">
          {[0, 12, 24, 36, 48].map((h) => (
            <span key={h} style={{ left: pc(h) }}>{h} h</span>
          ))}
        </div>
      </div>
      <p className="ad4-sum">
        Worst case: a document arrives just after a submission → waits <b>{w} h</b> for the next one + <b>{PROCESSING} h</b> processing = <b>{worst} h</b>
      </p>
      <p className={`ad4-say ${ok ? "good" : "bad"}`}>
        {worst < SLA && `${worst} h is inside the ${SLA}-hour promise, with ${SLA - worst} h to spare for polling and loading the results.`}
        {worst === SLA && `${worst} h only just meets the promise: zero margin for polling, retries or loading the results.`}
        {worst > SLA && `${worst} h breaks the promise by ${worst - SLA} h. Most batches finish much sooner, but you can only promise the worst case.`}
      </p>
    </div>
  );
}

// ── Day 17 · one big review pass vs per-file passes + an integration pass ─────────────
function ReviewPasses() {
  const files = Array.from({ length: 14 }, (_, i) => i + 1);
  return (
    <div className="ad4">
      <p className="visual-title">
        Reviewing a 14-file pull request. <em>One pass over everything, or focused passes?</em>
      </p>
      <div className="ad4-two">
        <div className="ad4-box bad">
          <span className="ad4-head">One pass, all 14 files</span>
          <div className="ad4-files one">
            {files.map((f) => (
              <i key={f} className={f <= 4 ? "deep" : "thin"}>{f}</i>
            ))}
          </div>
          <div className="ad4-pass">1 review call</div>
          <ul className="ad4-list">
            <li>Deep on a few files, superficial on the rest</li>
            <li>Same pattern flagged in one file, approved in another</li>
          </ul>
        </div>
        <div className="ad4-box good">
          <span className="ad4-head">Per-file passes + one integration pass</span>
          <div className="ad4-files">
            {files.map((f) => (
              <i key={f} className="deep">{f}</i>
            ))}
          </div>
          <div className="ad4-pass">14 calls · one file each · <b>local issues</b></div>
          <div className="ad4-pass">+ 1 call · how the files connect · <b>cross-file data flow</b></div>
          <ul className="ad4-list">
            <li>Every file gets the same depth</li>
            <li>Cross-file bugs have their own pass</li>
          </ul>
        </div>
      </div>
      <p className="ad4-key">Filled tile = file reviewed in depth · dashed tile = file only skimmed</p>
      <p className="ad4-say">
        The problem is attention spread over too much at once, not window size. A bigger context window gives more room, not more attention per file.
      </p>
    </div>
  );
}

// ── Day 14 · the same five candidates under a vague rule and under explicit criteria ─────────────
const CANDIDATES: { text: string; kind: "bug" | "security" | "style" | "local pattern" | "comment"; report: boolean }[] = [
  { text: "User input concatenated into a SQL string", kind: "security", report: true },
  { text: "slice(0, limit - 1) returns one row too few", kind: "bug", report: true },
  { text: "Variable is named tmp", kind: "style", report: false },
  { text: "for-loop where the reviewer would use map()", kind: "local pattern", report: false },
  { text: "Comment is terse, but what it says is true", kind: "comment", report: false },
];

function CriteriaFilter() {
  const [mode, setMode] = useState<"vague" | "explicit">("vague");
  const vague = mode === "vague";
  return (
    <div className="ad4">
      <p className="visual-title">
        Five things a reviewer could say about one diff. <em>Which instruction tells it what to leave out?</em>
      </p>
      <div className="ad4-pick">
        <span className="ad4-pick-label">Try it — the prompt says:</span>
        <div className="seg">
          <button className={vague ? "on" : ""} onClick={() => setMode("vague")} aria-pressed={vague}>“Be conservative”</button>
          <button className={!vague ? "on" : ""} onClick={() => setMode("explicit")} aria-pressed={!vague}>“Report bugs, security. Skip style.”</button>
        </div>
      </div>
      <div className="ad4-rows">
        {CANDIDATES.map((c) => {
          const shown = vague || c.report;
          return (
            <div key={c.text} className={`ad4-row ${shown ? "" : "off"}`}>
              <span className="ad4-kind">{c.kind}</span>
              <span className="ad4-text">{c.text}</span>
              <span className={`ad4-verdict ${shown ? (c.report ? "good" : "bad") : ""}`}>
                {vague ? (c.report ? "reported · real" : "reported · noise") : c.report ? "reported · real" : "skipped by rule"}
              </span>
            </div>
          );
        })}
      </div>
      <p className={`ad4-say ${vague ? "bad" : "good"}`}>
        {vague
          ? "“Conservative” names no category, and the model is confident about its nits too. Typical result: 5 findings, 3 of them noise."
          : "Each candidate is checked against a named category. 2 findings, both real. The rule did the filtering, not a confidence guess."}
      </p>
    </div>
  );
}

export const registry = {
  "a14-criteria-filter": { C: CriteriaFilter, caption: "A vague instruction leaves the filter to the model's confidence; explicit categories say what to report and what to skip." },
  "a15-nullable-field": { C: NullableField, caption: "A field the source may not contain must be allowed to be null, or the schema forces an invented value." },
  "a17-sla-window": { C: SlaWindow, caption: "Worst case = submission window + 24 hours of processing; it has to fit inside the SLA." },
  "a17-review-passes": { C: ReviewPasses, caption: "Per-file passes give every file the same attention; a separate integration pass looks across files." },
};
