/**
 * Domain 6 figures (days 12–13: context techniques, prompt revision, structured output, grounding).
 * Every figure is readable without touching anything: a labelled before/after or a labelled flow.
 */
import { useState, type ReactNode } from "react";
import { Curve, Frame, Link, Node, ShapeLegend, n, type N } from "./shapes";
import "./prompting.css";

// ── Day 12 · what each context technique leaves in the window ──
type Block = [label: string, size: number, kind?: "sys" | "tool" | "new" | "gone"];
const BEFORE: Block[] = [["system prompt", 1.5, "sys"], ["turn 1", 0.9], ["tool output A", 2, "tool"], ["turn 2", 0.9], ["tool output B", 2, "tool"], ["turn 3", 0.9], ["tool output C", 2, "tool"]];
const TECHNIQUES: { name: string; fixes: string; blocks: Block[]; does: string; loses: string }[] = [
  {
    name: "Context editing",
    fixes: "for bloat",
    blocks: [["system prompt", 1.5, "sys"], ["turn 1", 0.9], ["cleared", 0.9, "gone"], ["turn 2", 0.9], ["cleared", 0.9, "gone"], ["turn 3", 0.9], ["tool output C", 2, "tool"]],
    does: "Old tool results are swapped for placeholders; the most recent are kept.",
    loses: "the raw old tool output. The conversation stays word for word.",
  },
  {
    name: "Compaction",
    fixes: "for bloat",
    blocks: [["system prompt", 1.5, "sys"], ["summary of everything earlier", 3, "new"]],
    does: "Earlier context is replaced by a summary.",
    loses: "exact wording, and anything the summary left out.",
  },
  {
    name: "Subagent isolation",
    fixes: "prevents bloat",
    blocks: [["system prompt", 1.5, "sys"], ["turn 1", 0.9], ["result A", 0.9, "new"], ["turn 2", 0.9], ["result B", 0.9, "new"], ["turn 3", 0.9], ["result C", 0.9, "new"]],
    does: "The noisy work ran in separate windows; only compact results ever entered this one.",
    loses: "whatever the brief didn't include. Costs more total tokens.",
  },
  {
    name: "Fresh session + handoff",
    fixes: "for drift",
    blocks: [["system prompt", 1.5, "sys"], ["handoff note", 1.6, "new"]],
    does: "A new session starts from a note you write.",
    loses: "everything not in the note — which is the point when the history is misleading.",
  },
];

function Strip({ blocks }: { blocks: Block[] }) {
  const used = blocks.reduce((a, b) => a + b[1], 0);
  return (
    <div className="pr-strip">
      {blocks.map(([label, size, kind], i) => (
        <span key={i} className={`pr-block ${kind ?? ""}`} style={{ flex: `${size} 1 0` }}>
          {label}
        </span>
      ))}
      {used < 10.1 && <span className="pr-block free" style={{ flex: `${10.2 - used} 1 0` }}>free</span>}
    </div>
  );
}

function Tabs({ names, value, onChange }: { names: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <div className="seg pr-tabs" role="tablist">
      {names.map((x, k) => (
        <button key={x} role="tab" aria-selected={k === value} className={k === value ? "on" : ""} onClick={() => onChange(k)}>
          {x}
        </button>
      ))}
    </div>
  );
}

export function ContextTechniques() {
  const [i, setI] = useState(0);
  const t = TECHNIQUES[i];
  return (
    <div>
      <p className="visual-title">One full context window, four ways to free it. <em>What is left, and what did you lose?</em></p>
      <Tabs names={TECHNIQUES.map((x) => x.name)} value={i} onChange={setI} />
      <div className="pr-stage tech">
        <div className="pr-tech before">
          <h4>Before <span>a long session; most of the window is old tool output</span></h4>
          <Strip blocks={BEFORE} />
        </div>
        <div className="pr-tech fade-in" key={t.name}>
          <h4>After {t.name.toLowerCase()} <span className="chip">{t.fixes}</span></h4>
          <Strip blocks={t.blocks} />
          <p>{t.does} <b>You lose:</b> {t.loses}</p>
        </div>
      </div>
    </div>
  );
}

// ── Day 12 · a handoff note ────────────────────────────
const HANDOFF: [string, string][] = [
  ["Goal", "Move login from the sessions table to JWT."],
  ["Constraints, word for word", "“No downtime. Do not change the public API.”"],
  ["Decisions, and why", "Token goes in an httpOnly cookie — the mobile app needs it."],
  ["Current state", "auth.ts and middleware.ts changed. 41 of 43 tests pass."],
  ["Open items", "The 2 failing tests; token refresh."],
  ["Tried and rejected, and why", "Caching the sessions table: still too slow. Do not retry."],
];

export function HandoffNote() {
  return (
    <div>
      <p className="visual-title">A handoff note: <em>the six things a fresh session needs from the old one.</em></p>
      <dl className="pr-note">
        {HANDOFF.map(([k, v], i) => (
          <div key={k} className={i === 5 ? "key" : ""}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="pr-foot">The last line is the one people forget: without it, the new session tries the dead end again.</p>
    </div>
  );
}

// ── Day 12 · gap classes ───────────────────────────────
const GAPS: { name: string; means: string; bad: ReactNode; fix: ReactNode }[] = [
  { name: "Ambiguous rule", means: "fuzzy wording the model follows literally", bad: "“Escalate urgent tickets.”", fix: "State the decision rule: “Escalate when the customer cannot log in or was charged twice.”" },
  { name: "Conflicting rules", means: "two rules collide, no priority given", bad: "“Keep answers short.” “Always explain every step.”", fix: "Say which one wins: “If they conflict, short wins.”" },
  { name: "Negative-only", means: "says what to avoid, never what to do", bad: "“Don't call it billing.”", fix: "Say what to do: “Classify by who must act to resolve it.”" },
  { name: "Misplaced", means: "the instruction sits in the wrong place", bad: "A permanent rule pasted into one user message.", fix: "Persistent rules go in the system prompt; per-request input goes in the user turn." },
  { name: "Missing output constraints", means: "format or allowed values never stated", bad: "“Classify the ticket.”", fix: "“Answer with exactly one of: billing, technical, other.”" },
  { name: "Undelimited input", means: "instructions and pasted text run together", bad: "The ticket text pasted straight after the instructions.", fix: <>Wrap it in <code>&lt;ticket&gt;…&lt;/ticket&gt;</code> and say it is data, not instructions.</> },
];

export function GapClasses() {
  const [i, setI] = useState(0);
  const g = GAPS[i];
  return (
    <div>
      <p className="visual-title">Six kinds of gap in a prompt. <em>Each has its own fix.</em></p>
      <div className="pr-gaps">
        <div className="pr-gap-list" role="tablist" aria-orientation="vertical">
          {GAPS.map((x, k) => (
            <button key={x.name} role="tab" aria-selected={k === i} className={k === i ? "on" : ""} onClick={() => setI(k)}>
              <b>{x.name}</b>
              <small>{x.means}</small>
            </button>
          ))}
        </div>
        <dl className="pr-gap-stage fade-in" key={g.name}>
          <dt>The prompt says</dt>
          <dd className="bad">{g.bad}</dd>
          <dt>The fix</dt>
          <dd className="fix">{g.fix}</dd>
        </dl>
      </div>
    </div>
  );
}

// ── Day 12 · examples that anchor vs examples that teach ──
const ANCHOR: [string, string][] = [
  ["I was charged twice this month.", "billing"],
  ["My invoice shows the wrong amount.", "billing"],
  ["My card was charged again today.", "billing"],
];
const TEACH: [string, string, string][] = [
  ["I was charged twice this month.", "billing", "short"],
  ["The invoice page crashes every time I open it on my phone, and I have tried two browsers.", "technical", "long · other side of the boundary"],
  ["(empty ticket)", "none", "the empty case"],
];

export function ExampleSets() {
  return (
    <div>
      <p className="visual-title">The model copies whatever your examples have in common. <em>Make sure that is only the rule.</em></p>
      <div className="pr-two">
        <div className="pr-set">
          <h4>Three similar examples</h4>
          {ANCHOR.map(([t, l]) => (
            <div className="pr-ex" key={t}><span>{t}</span><b>→ {l}</b></div>
          ))}
          <p className="pr-bad">Same length, same phrasing, same label. The model copies all three: it over-anchors.</p>
        </div>
        <div className="pr-set">
          <h4>Three diverse examples</h4>
          {TEACH.map(([t, l, tag]) => (
            <div className="pr-ex" key={t}><span>{t}<small>{tag}</small></span><b>→ {l}</b></div>
          ))}
          <p className="pr-good">Different lengths, both sides of the boundary, the empty case. Only the rule is shared.</p>
        </div>
      </div>
    </div>
  );
}

// ── Day 13 · shape vs guarantee ────────────────────────
function Lane({ title, tone, send, back, parse, note }: { title: string; tone: "bad" | "good"; send: ReactNode; back: ReactNode; parse: string; note: string }) {
  return (
    <div className="pr-lane">
      <h4>{title}</h4>
      <div className="pr-lane-row">
        <div className="pr-step"><small>You send</small><div className="pr-box">{send}</div></div>
        <span className="pr-arrow" aria-hidden>→</span>
        <div className="pr-step"><small>The model returns</small><div className="pr-box mono">{back}</div></div>
        <span className="pr-arrow" aria-hidden>→</span>
        <div className="pr-step"><small>Your parser</small><div className={`pr-box verdict ${tone}`}>{parse}</div></div>
      </div>
      <p className={tone === "bad" ? "pr-bad" : "pr-good"}>{note}</p>
    </div>
  );
}

export function ShapeVsGuarantee() {
  return (
    <div>
      <p className="visual-title">Two ways to ask for JSON. <em>Only one of them is a guarantee.</em></p>
      <Lane
        title="1 · A format instruction in the prompt"
        tone="bad"
        send={<>“Respond only with JSON matching…”</>}
        back={<><i>Sure! Here is the JSON:</i>{"\n"}{'{ "total": 401, }'}</>}
        parse="Sometimes throws"
        note="A request. It usually works — and occasionally you get a prose preface, a trailing comma or a missing field."
      />
      <Lane
        title="2 · Structured outputs"
        tone="good"
        send={<>The same prompt + your schema in <code>output_config.format</code></>}
        back={'{ "total": 401,\n  "currency": "EUR" }'}
        parse="Matches the schema"
        note="A constraint: the model can only generate output that fits the schema. Two exceptions — a refusal or a max_tokens cut-off — so check stop_reason first."
      />
    </div>
  );
}

// ── Day 13 · validate → re-prompt → escalate ───────────
export function ValidateLoop() {
  const a = n(38, 46, 64), m = n(160, 46, 120, 42), c = n(340, 46, 150, 42), o = n(520, 46, 96), h = n(390, 168, 170);
  return (
    <div>
      <p className="visual-title">The schema checks the shape. <em>Your code checks whether the values are right.</em></p>
      <Frame h={196} w={580} label="An LLM call returns schema-shaped output; code checks business rules; on pass the output is used; on fail the model is re-prompted with the specific error; after one or two retries it goes to a human or an error queue">
        <Node at={a} kind="io" label="Input" />
        <Link a={a} b={m} />
        <Node at={m} kind="llm" label="LLM call" sub="output fits the schema" />
        <Link a={m} b={c} />
        <Node at={c} kind="code" label="business rules" sub="sums, dates, ids exist" />
        <Link a={c} b={o} label="pass" />
        <Node at={o} kind="io" label="Use the data" />
        <Curve d="M320 69 C 320 112, 160 112, 160 73" label="fail → re-prompt with the specific error" lx={240} ly={124} />
        <Curve d="M390 69 L 390 145" />
        <text x="398" y="104" fontSize="10.5" fill="var(--muted)">still failing after</text>
        <text x="398" y="117" fontSize="10.5" fill="var(--muted)">1–2 retries</text>
        <Node at={h} kind="io" label="human / error queue" />
      </Frame>
      <ShapeLegend />
      <p className="pr-foot">
        The re-prompt carries the original input, the previous output and the exact failure, for example <span className="pr-mono">“line items sum to 410.00 but total is 401.00”</span>.
      </p>
    </div>
  );
}

// ── Day 13 · the three outcomes of a grounded request ──
export function GroundedOutcomes() {
  return (
    <div>
      <p className="visual-title">You ask a question over your documents. Three things can come back — <em>your code handles each one.</em></p>
      <div className="pr-sent">
        <small>You send</small>
        <span>the documents, with citations enabled</span>
        <span>“Answer only from the documents. If they don't contain the answer, reply exactly NOT_FOUND.”</span>
      </div>
      <div className="pr-out head"><span>What comes back</span><span>What your code does</span></div>
      <div className="pr-out">
        <div className="pr-box">
          “Refunds are available within 30 days.”
          <span className="pr-cite">citation → <code>cited_text</code>: “…within 30 days of purchase…” · page 4</span>
        </div>
        <div className="pr-do good"><b>Show it, with its source.</b> The citation is a valid pointer into a document you supplied.</div>
      </div>
      <div className="pr-out">
        <div className="pr-box mono">NOT_FOUND</div>
        <div className="pr-do"><b>Show “not found”.</b> The model abstained, as you told it to.</div>
      </div>
      <div className="pr-out">
        <div className="pr-box">
          “Refunds take 5 business days.”
          <span className="pr-cite none">no citations</span>
        </div>
        <div className="pr-do bad"><b>Treat it as unsupported.</b> Don't present it as grounded.</div>
      </div>
    </div>
  );
}

// ── Day 13 · full context vs retrieval ─────────────────
export function FullVsRetrieval() {
  const [i, setI] = useState(0);
  const d = n(96, 30, 160, 40), q = n(96, 92, 110), l = n(310, 61, 110, 40), an = n(480, 61, 84);
  const diag = (from: N, to: N) => (
    <line x1={from.x + from.w / 2 + 2} y1={from.y} x2={to.x - to.w / 2 - 5} y2={to.y} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
  );
  const rq = n(44, 36, 76), rs = n(160, 36, 104, 40), rp = n(296, 36, 112), rl = n(420, 36, 88, 40), ra = n(516, 36, 68), rc = n(160, 116, 176, 40);
  return (
    <div>
      <p className="visual-title">Two ways to give the model your documents: <em>all of them every time, or only the relevant passages.</em></p>
      <Tabs names={["Full context", "Retrieval"]} value={i} onChange={setI} />
      {i === 0 ? (
        <div className="pr-arch fade-in" key="full">
          <div className="pr-arch-svg">
            <Frame h={122} w={560} label="Full context: the whole corpus, as a cached prefix, and the question go into one LLM call">
              <Node at={d} kind="io" label="Whole corpus" sub="sent every time, cached" />
              <Node at={q} kind="io" label="Question" />
              {diag(d, l)}
              {diag(q, l)}
              <Node at={l} kind="llm" label="LLM call" />
              <Link a={l} b={an} />
              <Node at={an} kind="io" label="Answer" />
            </Frame>
          </div>
          <p><b>Choose when</b> the corpus fits in the window, is reused often and changes rarely. Nothing to build, and no passage can be missed.</p>
        </div>
      ) : (
        <div className="pr-arch fade-in" key="retrieval">
          <div className="pr-arch-svg">
            <Frame h={146} w={560} label="Retrieval: code searches an index of the corpus for the question and passes only the top passages to the LLM call">
              <Node at={rq} kind="io" label="Question" />
              <Link a={rq} b={rs} />
              <Node at={rs} kind="code" label="search" sub="an index" />
              <Link a={rs} b={rp} />
              <Node at={rp} kind="io" label="top passages" />
              <Link a={rp} b={rl} />
              <Node at={rl} kind="llm" label="LLM call" />
              <Link a={rl} b={ra} />
              <Node at={ra} kind="io" label="Answer" />
              <Link a={rc} b={rs} />
              <Node at={rc} kind="io" label="Whole corpus" sub="stays outside, updated separately" />
            </Frame>
          </div>
          <p><b>Choose when</b> the corpus is too big to fit, or changes daily or per user. The new risk: the search can miss the right passage.</p>
        </div>
      )}
      <ShapeLegend />
    </div>
  );
}

export const registry = {
  "context-techniques": { C: ContextTechniques, caption: "Every technique frees space by giving something up; pick the one whose loss you can afford." },
  "handoff-note": { C: HandoffNote, caption: "A fresh session knows only what the handoff note says, including which approaches already failed." },
  "gap-classes": { C: GapClasses, caption: "Name the kind of gap first; the fix follows from the name." },
  "example-sets": { C: ExampleSets, caption: "Similar examples teach their accidents; diverse examples teach the rule." },
  "shape-vs-guarantee": { C: ShapeVsGuarantee, caption: "An instruction shapes the output; a schema constrains it." },
  "validate-loop": { C: ValidateLoop, caption: "Schema-valid is not correct: check the rules in code, re-prompt with the exact error, then escalate." },
  "grounded-outcomes": { C: GroundedOutcomes, caption: "A cited answer is grounded, NOT_FOUND is an honest miss, and an uncited claim is unsupported." },
  "full-vs-retrieval": { C: FullVsRetrieval, caption: "Send everything when it fits and is stable; retrieve when it is too big or changes too often." },
};
