/**
 * One visual language for every architecture diagram in the app, so a shape learned once reads
 * the same everywhere:
 *   filled, rounded box  = an LLM call (the model decides something)
 *   dashed, square box   = your code (a deterministic step)
 *   pill                 = data going in or coming out
 * The question every diagram answers is the same: who draws the arrows?
 */
import { useState, type ReactNode } from "react";

export type ShapeId = "single" | "workflow" | "agent" | "chain" | "routing" | "parallel" | "evaluator" | "orchestrator";

type Kind = "llm" | "code" | "io";
export interface N { x: number; y: number; w: number; h: number }

export const n = (x: number, y: number, w = 88, h = 36): N => ({ x, y, w, h });

export function Node({ at, kind, label, sub, dim }: { at: N; kind: Kind; label: string; sub?: string; dim?: boolean }) {
  const { x, y, w, h } = at;
  const style =
    kind === "llm"
      ? { fill: "var(--accent-soft)", stroke: "var(--accent)", rx: 9, dash: undefined }
      : kind === "code"
        ? { fill: "var(--surface)", stroke: "var(--ink-2)", rx: 3, dash: "4 3" }
        : { fill: "transparent", stroke: "var(--line-strong)", rx: h / 2, dash: undefined };
  return (
    <g opacity={dim ? 0.35 : 1}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={style.rx} fill={style.fill} stroke={style.stroke} strokeWidth="1.5" strokeDasharray={style.dash} />
      <text x={x} y={sub ? y - 2 : y + 4.5} textAnchor="middle" fontSize="13" fontWeight={kind === "llm" ? 600 : 500} fontFamily={kind === "code" ? "var(--font-mono)" : undefined} fill={kind === "io" ? "var(--ink-2)" : "var(--ink)"}>
        {label}
      </text>
      {sub && (
        <text x={x} y={y + 12} textAnchor="middle" fontSize="10.5" fill="var(--muted)">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Straight arrow from the edge of `a` to the edge of `b` (left→right, or vertical when stacked). */
export function Link({ a, b, label, dim, labelDy = -6 }: { a: N; b: N; label?: string; dim?: boolean; labelDy?: number }) {
  const vertical = Math.abs(a.x - b.x) < 4;
  const x1 = vertical ? a.x : a.x + a.w / 2 + 2;
  const y1 = vertical ? a.y + (b.y > a.y ? a.h / 2 + 2 : -a.h / 2 - 2) : a.y;
  const x2 = vertical ? b.x : b.x - b.w / 2 - 5;
  const y2 = vertical ? b.y + (b.y > a.y ? -b.h / 2 - 5 : b.h / 2 + 5) : b.y;
  return (
    <g opacity={dim ? 0.3 : 1}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
      {label && (
        <text x={(x1 + x2) / 2 + (vertical ? 8 : 0)} y={(y1 + y2) / 2 + (vertical ? 4 : labelDy)} textAnchor={vertical ? "start" : "middle"} fontSize="10.5" fill="var(--muted)">
          {label}
        </text>
      )}
    </g>
  );
}

export function Curve({ d, label, lx, ly }: { d: string; label?: string; lx?: number; ly?: number }) {
  return (
    <g>
      <path d={d} fill="none" stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
      {label && (
        <text x={lx} y={ly} textAnchor="middle" fontSize="10.5" fill="var(--muted)">
          {label}
        </text>
      )}
    </g>
  );
}

export function Frame({ h, w = 520, label, children }: { h: number; w?: number; label: string; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} style={{ display: "block", width: "100%", height: "auto" }}>
      <defs>
        <marker id="shape-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink-2)" />
        </marker>
      </defs>
      {children}
    </svg>
  );
}

const DIAGRAMS: Record<ShapeId, () => ReactNode> = {
  single: () => {
    const a = n(70, 40, 80), b = n(260, 40, 110), c = n(450, 40, 80);
    return (
      <Frame h={80} label="Single call: input, one LLM call, output">
        <Node at={a} kind="io" label="Input" />
        <Link a={a} b={b} />
        <Node at={b} kind="llm" label="LLM call" />
        <Link a={b} b={c} />
        <Node at={c} kind="io" label="Output" />
      </Frame>
    );
  },
  workflow: () => DIAGRAMS.chain(),
  chain: () => {
    const a = n(38, 40, 64), b = n(138, 40, 84), g = n(245, 40, 84), c = n(352, 40, 84), d = n(468, 40, 72);
    return (
      <Frame h={112} label="Prompt chaining: LLM call, a check in code, then the next LLM call">
        <Node at={a} kind="io" label="Input" />
        <Link a={a} b={b} />
        <Node at={b} kind="llm" label="LLM 1" sub="outline" />
        <Link a={b} b={g} />
        <Node at={g} kind="code" label="check" />
        <Link a={g} b={c} label="ok" />
        <Node at={c} kind="llm" label="LLM 2" sub="write" />
        <Link a={c} b={d} />
        <Node at={d} kind="io" label="Output" />
        <Curve d="M245 60 L245 86" />
        <text x="245" y="104" textAnchor="middle" fontSize="10.5" fill="var(--muted)">not ok → stop or retry</text>
      </Frame>
    );
  },
  routing: () => {
    const a = n(36, 80, 60), b = n(130, 80, 84), r = n(232, 80, 76);
    const p1 = n(356, 26, 116), p2 = n(356, 80, 116), p3 = n(356, 134, 116), o = n(478, 80, 64);
    const diag = (from: N, to: N, dim: boolean, rev = false) => (
      <line
        x1={from.x + from.w / 2 + 2} y1={from.y} x2={to.x - to.w / 2 - 5} y2={to.y}
        stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" opacity={dim ? 0.3 : 1} key={`${from.y}-${to.y}-${rev}`}
      />
    );
    return (
      <Frame h={160} label="Routing: classify with one LLM call, code sends the input to one specialized prompt">
        <Node at={a} kind="io" label="Input" />
        <Link a={a} b={b} />
        <Node at={b} kind="llm" label="LLM" sub="classify" />
        <Link a={b} b={r} />
        <Node at={r} kind="code" label="switch" />
        {diag(r, p1, false)}
        {diag(r, p2, true)}
        {diag(r, p3, true)}
        <Node at={p1} kind="llm" label="Billing prompt" />
        <Node at={p2} kind="llm" label="Tech prompt" dim />
        <Node at={p3} kind="llm" label="General prompt" dim />
        {diag(p1, o, false, true)}
        <Node at={o} kind="io" label="Output" />
        <text x="232" y="118" textAnchor="middle" fontSize="10.5" fill="var(--muted)">only one branch runs</text>
      </Frame>
    );
  },
  parallel: () => {
    const a = n(36, 80, 60), s = n(128, 80, 72);
    const p1 = n(260, 26, 104), p2 = n(260, 80, 104), p3 = n(260, 134, 104);
    const m = n(392, 80, 72), o = n(482, 80, 64);
    const diag = (from: N, to: N) => (
      <line x1={from.x + from.w / 2 + 2} y1={from.y} x2={to.x - to.w / 2 - 5} y2={to.y} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" key={`${from.x}-${from.y}-${to.y}`} />
    );
    return (
      <Frame h={160} label="Parallelization: code splits the work, several LLM calls run at the same time, code merges the results">
        <Node at={a} kind="io" label="Input" />
        <Link a={a} b={s} />
        <Node at={s} kind="code" label="split" />
        {[p1, p2, p3].map((p) => diag(s, p))}
        <Node at={p1} kind="llm" label="LLM · part A" />
        <Node at={p2} kind="llm" label="LLM · part B" />
        <Node at={p3} kind="llm" label="LLM · part C" />
        {[p1, p2, p3].map((p) => diag(p, m))}
        <Node at={m} kind="code" label="merge" />
        <Link a={m} b={o} />
        <Node at={o} kind="io" label="Output" />
        <text x="128" y="118" textAnchor="middle" fontSize="10.5" fill="var(--muted)">all run at once</text>
      </Frame>
    );
  },
  evaluator: () => {
    const a = n(40, 40, 64), g = n(160, 40, 100), e = n(320, 40, 100), o = n(470, 40, 72);
    return (
      <Frame h={120} label="Evaluator–optimizer: one LLM call generates, another evaluates, feedback loops back until it passes">
        <Node at={a} kind="io" label="Input" />
        <Link a={a} b={g} />
        <Node at={g} kind="llm" label="LLM" sub="generate" />
        <Link a={g} b={e} label="draft" />
        <Node at={e} kind="llm" label="LLM" sub="evaluate" />
        <Link a={e} b={o} label="pass" />
        <Node at={o} kind="io" label="Output" />
        <Curve d="M320 60 C 320 100, 160 100, 160 65" label="fail → feedback, try again" lx={240} ly={108} />
      </Frame>
    );
  },
  orchestrator: () => {
    const a = n(38, 60, 64), o = n(160, 60, 112, 40), out = n(160, 140, 80);
    const s1 = n(400, 26, 150), s2 = n(400, 80, 150), s3 = n(400, 134, 150);
    const both = (to: N) => (
      <line
        x1={o.x + o.w / 2 + 5} y1={o.y} x2={to.x - to.w / 2 - 5} y2={to.y}
        stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" markerStart="url(#shape-arrow)" key={to.y}
      />
    );
    return (
      <Frame h={166} label="Orchestrator–worker: an orchestrator LLM sends briefs to subagents and receives compact results">
        <Node at={a} kind="io" label="Goal" />
        <Link a={a} b={o} />
        <Node at={o} kind="llm" label="Orchestrator" sub="plans, delegates" />
        {[s1, s2, s3].map(both)}
        <text x="278" y="22" textAnchor="middle" fontSize="10.5" fill="var(--muted)">brief →</text>
        <text x="278" y="124" textAnchor="middle" fontSize="10.5" fill="var(--muted)">← result</text>
        <Node at={s1} kind="llm" label="Subagent" sub="its own clean context" />
        <Node at={s2} kind="llm" label="Subagent" sub="its own clean context" />
        <Node at={s3} kind="llm" label="Subagent" sub="its own clean context" />
        <Link a={o} b={out} />
        <Node at={out} kind="io" label="Answer" />
      </Frame>
    );
  },
  agent: () => {
    const a = n(40, 44, 64), m = n(190, 44, 116, 42), t = n(410, 44, 110, 42), o = n(190, 126, 80);
    return (
      <Frame h={148} label="Agent: the model calls tools in a loop and decides by itself when it is done">
        <Node at={a} kind="io" label="Goal" />
        <Link a={a} b={m} />
        <Node at={m} kind="llm" label="Model" sub="picks the next step" />
        <Node at={t} kind="code" label="tools" sub="search, edit, run…" />
        <Curve d="M250 34 C 290 14, 320 14, 351 32" label="tool call" lx={300} ly={12} />
        <Curve d="M353 56 C 320 76, 290 76, 253 58" label="result" lx={300} ly={88} />
        <Link a={m} b={o} />
        <text x="180" y="86" textAnchor="end" fontSize="10.5" fill="var(--muted)">when it decides</text>
        <text x="180" y="99" textAnchor="end" fontSize="10.5" fill="var(--muted)">it is done</text>
        <Node at={o} kind="io" label="Answer" />
        <text x="410" y="88" textAnchor="middle" fontSize="10.5" fill="var(--muted)">repeats as many times</text>
        <text x="410" y="101" textAnchor="middle" fontSize="10.5" fill="var(--muted)">as the model wants</text>
      </Frame>
    );
  },
};

export function ShapeDiagram({ id }: { id: ShapeId }) {
  return <>{DIAGRAMS[id]()}</>;
}

/** The key every diagram shares. Shown once per figure. */
export function ShapeLegend() {
  return (
    <div className="shape-legend">
      <span><i className="sw llm" /> LLM call — the model decides</span>
      <span><i className="sw code" /> your code — fixed, deterministic</span>
      <span><i className="sw io" /> data in / out</span>
    </div>
  );
}

// ── Day 1 · the three tiers ────────────────────────────
const TIERS: { id: ShapeId; name: string; who: string; cost: string }[] = [
  { id: "single", name: "Single call", who: "One step. Nothing to decide.", cost: "Cheapest, fastest, most predictable" },
  { id: "workflow", name: "Workflow", who: "Your code decides the path.", cost: "Predictable cost, reproducible, easy to audit" },
  { id: "agent", name: "Agent", who: "The model decides the path.", cost: "Most flexible; costs more, slower, less predictable" },
];

const TASKS: { label: string; steps: [string, boolean][]; tier: number; why: string }[] = [
  {
    label: "Tag a support ticket by topic",
    steps: [["One call enough?", true]],
    tier: 0,
    why: "One well-defined step. Anything more is overhead.",
  },
  {
    label: "Insurance claim: extract → validate → route",
    steps: [["One call enough?", false], ["Steps known in advance?", true]],
    tier: 1,
    why: "Several steps, but always the same ones — so code owns the path and every decision is logged.",
  },
  {
    label: "Fix a failing CI job (a human reviews the PR)",
    steps: [["One call enough?", false], ["Steps known in advance?", false], ["Mistakes caught, and worth the cost?", true]],
    tier: 2,
    why: "The path depends on what it finds, tests and review catch mistakes, and the result pays for the extra cost.",
  },
  {
    label: "Send refunds automatically, nobody reviews",
    steps: [["One call enough?", false], ["Steps known in advance?", false], ["Mistakes caught, and worth the cost?", false]],
    tier: 1,
    why: "Open-ended, but a mistake can't be caught — don't hand over autonomy. Step down to a workflow with a human checkpoint at the risky step.",
  },
];

export function AutonomyLadder() {
  // Everything that changes stays in one screen: pick a tier (or a task) and the diagram right
  // next to it updates — no scrolling between the control and its effect.
  const [tier, setTier] = useState(0);
  const [task, setTask] = useState<number | null>(null);
  const t = task === null ? null : TASKS[task];
  return (
    <div className="tiers">
      <p className="visual-title">Three ways to build it. The only difference: <em>who decides the next step?</em></p>
      <div className="tier-tabs" role="tablist">
        {TIERS.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={i === tier} className={`tier-tab ${i === tier ? "on" : ""}`} onClick={() => { setTier(i); setTask(null); }}>
            <span className="tier-n">{i + 1}</span>
            <strong>{x.name}</strong>
            <span className="tier-who">{x.who}</span>
          </button>
        ))}
      </div>
      <div className="tier-stage">
        <div className="tier-diagram fade-in" key={tier}>
          <ShapeDiagram id={TIERS[tier].id} />
        </div>
        <p className="tier-cost">{TIERS[tier].cost}</p>
        <ShapeLegend />
      </div>
      <div className="tier-try">
        <span className="tier-try-label">Which one does this task need?</span>
        <div className="controls" style={{ marginBottom: 10 }}>
          {TASKS.map((x, i) => (
            <button key={x.label} className={`toggle ${i === task ? "on" : ""}`} onClick={() => { setTask(i); setTier(x.tier); }} aria-pressed={i === task}>
              {x.label}
            </button>
          ))}
        </div>
        {t ? (
          <p className="tier-answer fade-in" key={task}>
            {t.steps.map(([q, yes]) => (
              <span key={q} className="tier-q">
                {q} <b className={yes ? "yes" : "no"}>{yes ? "Yes" : "No"}</b>
              </span>
            ))}
            <span className="tier-verdict">→ <strong>{TIERS[t.tier].name}.</strong> {t.why}</span>
          </p>
        ) : (
          <p className="tier-answer muted">Pick a task: you'll see the questions to ask, and the answer lights up above.</p>
        )}
      </div>
    </div>
  );
}

// ── Day 1 · workflow shapes ────────────────────────────
const SHAPES: { id: ShapeId; name: string; what: string; example: string; when: string }[] = [
  {
    id: "chain",
    name: "Prompt chaining",
    what: "Break one task into steps. The output of each LLM call becomes the input of the next, and your code can check the result between steps.",
    example: "Write an outline → code checks it has 5 sections → write the article from the outline.",
    when: "The task splits cleanly into fixed steps that happen in order.",
  },
  {
    id: "routing",
    name: "Routing",
    what: "One LLM call classifies the input. Your code then sends it to the one prompt (or model) specialized for that category.",
    example: "A support message is classified as billing, so only the billing prompt runs.",
    when: "Inputs fall into distinct categories that are each handled better separately.",
  },
  {
    id: "parallel",
    name: "Parallelization",
    what: "Your code splits the work into independent pieces, runs the LLM calls at the same time, and merges the results.",
    example: "Review a 3-chapter report: one call per chapter at once, then combine the three reviews.",
    when: "The pieces don't depend on each other, and you want speed or several independent opinions.",
  },
  {
    id: "evaluator",
    name: "Evaluator–optimizer",
    what: "One LLM call produces a draft, a second one judges it against clear criteria, and the feedback goes back for another try — until it passes or your code hits a retry limit.",
    example: "Translate a paragraph → a reviewer call flags a wrong nuance → translate again with that feedback.",
    when: "You have clear quality criteria, and a second pass measurably improves the result.",
  },
];

export function WorkflowShapes() {
  const [i, setI] = useState(0);
  const s = SHAPES[i];
  return (
    <div>
      <p className="visual-title">Four common workflow shapes. In all of them, <em>your code draws the arrows.</em></p>
      <div className="seg" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        {SHAPES.map((x, k) => (
          <button key={x.id} className={k === i ? "on" : ""} onClick={() => setI(k)}>
            {x.name}
          </button>
        ))}
      </div>
      <div key={s.id} className="fade-in">
        <ShapeDiagram id={s.id} />
        <p className="shape-what">{s.what}</p>
        <dl className="shape-facts">
          <dt>Example</dt>
          <dd>{s.example}</dd>
          <dt>Use when</dt>
          <dd>{s.when}</dd>
        </dl>
      </div>
      <ShapeLegend />
    </div>
  );
}
