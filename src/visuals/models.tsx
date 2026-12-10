/** Day 10 figures: the context window, sampling, effort, and choosing a tier. */
import { useState } from "react";
import "./models.css";

// ── Context window vs max_tokens ───────────────────────
const SEGS: { w: number; l1: string; l2?: string }[] = [
  { w: 84, l1: "tool", l2: "definitions" },
  { w: 70, l1: "system", l2: "prompt" },
  { w: 176, l1: "message history", l2: "every earlier turn" },
  { w: 70, l1: "new", l2: "message" },
];
function Brace({ x1, x2, y, up, color = "var(--ink-2)" }: { x1: number; x2: number; y: number; up?: boolean; color?: string }) {
  const t = up ? 6 : -6;
  return <path d={`M${x1} ${y + t} L${x1} ${y} L${x2} ${y} L${x2} ${y + t}`} fill="none" stroke={color} strokeWidth="1.5" />;
}
export function WindowBudget() {
  const [tight, setTight] = useState(false);
  let x = 20;
  const capEnd = tight ? 500 : 580;
  return (
    <div>
      <p className="visual-title">One request: everything below must fit in the context window — but <em>max_tokens limits only the output.</em></p>
      <div className="controls">
        <span className="md-ask">Try it — set max_tokens for a hard question:</span>
        <button className={`toggle ${!tight ? "on" : ""}`} onClick={() => setTight(false)} aria-pressed={!tight}>Room for thinking + reply</button>
        <button className={`toggle ${tight ? "on" : ""}`} onClick={() => setTight(true)} aria-pressed={tight}>Room for a short reply only</button>
      </div>
      <svg viewBox="0 0 600 152" role="img" aria-label="A bar showing what fills the context window: tool definitions, system prompt, message history, the new message, and this turn's output (thinking plus reply). max_tokens covers only the output part.">
        <text x="300" y="16" textAnchor="middle" fontSize="12" fill="var(--ink)" fontWeight="600">context window — 1M tokens on current models</text>
        <Brace x1={20} x2={580} y={26} up />
        {SEGS.map((s) => {
          const x0 = x;
          x += s.w;
          return (
            <g key={s.l1}>
              <rect x={x0} y={44} width={s.w} height={46} fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x={x0 + s.w / 2} y={s.l2 ? 63 : 71} textAnchor="middle" fontSize="11.5" fill="var(--ink)">{s.l1}</text>
              {s.l2 && <text x={x0 + s.w / 2} y={78} textAnchor="middle" fontSize="11" fill="var(--ink-2)">{s.l2}</text>}
            </g>
          );
        })}
        <rect x={420} y={44} width={80} height={46} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
        <text x={460} y={71} textAnchor="middle" fontSize="11.5" fill="var(--ink)" fontWeight="600">thinking</text>
        <rect x={500} y={44} width={80} height={46} fill={tight ? "transparent" : "var(--accent-soft)"} stroke={tight ? "var(--bad)" : "var(--accent)"} strokeWidth="1.5" strokeDasharray={tight ? "4 3" : undefined} />
        <text x={540} y={tight ? 63 : 71} textAnchor="middle" fontSize="11.5" fill={tight ? "var(--bad)" : "var(--ink)"} fontWeight="600">reply</text>
        {tight && <text x={540} y={78} textAnchor="middle" fontSize="11" fill="var(--bad)">never written</text>}

        <Brace x1={20} x2={416} y={108} />
        <text x={218} y={126} textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">input — the API is stateless, so all of it is resent every turn</text>
        <Brace x1={424} x2={capEnd} y={108} color="var(--accent)" />
        <text x={(424 + capEnd) / 2} y={126} textAnchor="middle" fontSize="11.5" fill="var(--accent-ink)" fontWeight="600">max_tokens</text>
        <text x={500} y={143} textAnchor="middle" fontSize="11" fill="var(--ink-2)">{tight ? "used up by thinking" : "caps this turn's output only"}</text>
      </svg>
      {tight ? (
        <p className="md-note bad md-fixed">Thinking counts toward the cap, so it is spent before the answer starts. The response stops with <code>stop_reason: "max_tokens"</code>: a thinking block and no text.</p>
      ) : (
        <p className="md-note good md-fixed">The cap leaves room for the reasoning <b>and</b> the answer. The model is never told the cap — it does not write shorter to fit.</p>
      )}
    </div>
  );
}

// ── Token sampling ─────────────────────────────────────
type Dist = { tok: string; p: number }[];
const QUEUES = ["billing", "technical", "sales"];
const PANELS: { id: string; kind: string; quote: string; dist: Dist; first: string[] }[] = [
  {
    id: "clear",
    kind: "A clear ticket",
    quote: "“I was charged twice.”",
    dist: [{ tok: "billing", p: 0.86 }, { tok: "technical", p: 0.08 }, { tok: "sales", p: 0.06 }],
    first: ["billing", "billing", "billing", "billing", "billing"],
  },
  {
    id: "ambig",
    kind: "An ambiguous ticket",
    quote: "“The invoice page crashes when I pay.”",
    dist: [{ tok: "billing", p: 0.44 }, { tok: "technical", p: 0.41 }, { tok: "sales", p: 0.15 }],
    first: ["billing", "technical", "technical", "billing", "technical"],
  },
];
function sample(d: Dist) {
  let r = Math.random();
  for (const x of d) if ((r -= x.p) <= 0) return x.tok;
  return d[d.length - 1].tok;
}
export function TokenSampling() {
  const [runs, setRuns] = useState<string[][]>(PANELS.map((p) => p.first));
  const again = () => setRuns(PANELS.map((p) => Array.from({ length: 5 }, () => sample(p.dist))));
  return (
    <div>
      <p className="visual-title">The model picks each next word at random, weighted by its probabilities — so <em>the same request can give different answers.</em></p>
      <div className="controls">
        <span className="md-ask" style={{ flex: "1 1 260px" }}>Prompt for both: “Route this ticket to one queue: billing, technical or sales.”</span>
        <button className="btn sm" onClick={again}>Try it — send both 5 more times</button>
      </div>
      <div className="md-two">
        {PANELS.map((p, k) => {
          const counts = QUEUES.map((q) => [q, runs[k].filter((r) => r === q).length] as const).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]);
          const top = counts[0][0];
          return (
            <div className="md-panel" key={p.id}>
              <h4>{p.kind}</h4>
              <p className="md-quote">{p.quote}</p>
              <p className="md-step">1 · Probability of each next word</p>
              {p.dist.map((d) => (
                <div className="md-bar" key={d.tok}>
                  <code>{d.tok}</code>
                  <span className="track"><span className="fill" style={{ width: `${d.p * 100}%` }} /></span>
                  <span className="pct">{Math.round(d.p * 100)}%</span>
                </div>
              ))}
              <p className="md-step" style={{ marginTop: 14 }}>2 · The identical request, sent 5 times</p>
              <div className="md-runs">
                {runs[k].map((r, i) => <span key={i} className={`md-run ${r !== top ? "alt" : ""}`}>{r}</span>)}
              </div>
              <p className="md-verdict">
                {counts.length === 1
                  ? <>One word dominates → <b>the same answer every time</b> (likely, never guaranteed).</>
                  : <>{counts.map(([q, c]) => `${c} × ${q}`).join(", ")} → <b>the decision itself flips</b> between runs.</>}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Effort scale ───────────────────────────────────────
const EFFORTS: { id: string; w: number; use: string; def?: string }[] = [
  { id: "low", w: 18, use: "Classification, routing, chat, subagents" },
  { id: "medium", w: 36, use: "The cost-saving step-down", def: "default on Opus 5.5 and Haiku 5.5" },
  { id: "high", w: 58, use: "The minimum for intelligence-sensitive work", def: "default on most current models" },
  { id: "xhigh", w: 80, use: "Hard coding and agentic work" },
  { id: "max", w: 100, use: "When correctness matters more than cost" },
];
export function EffortScale() {
  return (
    <div>
      <p className="visual-title">Effort is one dial with five settings: <em>each step up buys more thinking and more actions — and costs more tokens and time.</em></p>
      <div className="md-effort">
        <div className="md-effort-head">
          <span>effort</span>
          <span>tokens + latency</span>
          <span>rough guide: use it for</span>
        </div>
        {EFFORTS.map((e) => (
          <div className="md-effort-row" key={e.id}>
            <code>{e.id}</code>
            <span className="track"><span className="fill" style={{ width: `${e.w}%` }} /></span>
            <span>
              {e.use}
              {e.def && <span className="md-default">{e.def}</span>}
            </span>
          </div>
        ))}
      </div>
      <p className="md-note">Bars are a sketch, not measurements: the real curve depends on your workload, so sweep the levels on your own eval.</p>
    </div>
  );
}

// ── Tier line-up ───────────────────────────────────────
const LINEUP = [
  { name: "Haiku", id: "claude-haiku-5-5", tag: "Fastest and cheapest", use: "High-volume classification, routing, extraction, subagents." },
  { name: "Sonnet", id: "claude-sonnet-5-5", tag: "Speed plus capability", use: "Everyday coding and agent work." },
  { name: "Opus", id: "claude-opus-5-5", tag: "The default for long work", use: "Long-running agentic coding and knowledge work." },
  { name: "Fable", id: "claude-fable-5-2", tag: "Most capable, priciest", use: "Move here when Opus at higher effort still falls short on your eval." },
];
export function TierLineup() {
  return (
    <div>
      <p className="visual-title">Four tiers, one trade-off: <em>each step to the right is more capable — and slower and more expensive.</em></p>
      <div className="md-axis"><span>← faster, cheaper</span><i /><span>more capable, pricier →</span></div>
      <div className="md-tiers">
        {LINEUP.map((t) => (
          <div className="md-tier" key={t.id}>
            <h4>{t.name}</h4>
            <code>{t.id}</code>
            <p className="tag">{t.tag}</p>
            <p>{t.use}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Picking a tier under a binding constraint ──────────
interface Cand { name: string; effort: string; q: number; p95: number; cost: number }
const CANDS: Cand[] = [
  { name: "Haiku 5.5", effort: "low", q: 81, p95: 0.6, cost: 0.2 },
  { name: "Sonnet 5.5", effort: "medium", q: 91, p95: 1.5, cost: 1.0 },
  { name: "Opus 5.5", effort: "low", q: 93, p95: 1.9, cost: 1.4 },
  { name: "Sonnet 5.5", effort: "high", q: 92, p95: 3.2, cost: 1.9 },
  { name: "Opus 5.5", effort: "high", q: 96, p95: 4.5, cost: 3.5 },
  { name: "Fable 5.2", effort: "high", q: 99, p95: 8.0, cost: 9.0 },
];
const NEEDS: { label: string; rule: string; q: number; p95?: number; cost?: number; why: string }[] = [
  {
    label: "Contract review",
    rule: "quality floor: at least 95% of the hard cases",
    q: 95,
    why: "Two candidates clear the floor. Fable scores higher, but nothing here requires it — the cheaper one that passes wins.",
  },
  {
    label: "Live comment labels",
    rule: "latency: p95 under 1 s (plus at least 80% of the hard cases)",
    q: 80,
    p95: 1,
    why: "Only the small tier is fast enough, and it still clears the quality bar — so the small tier is the answer.",
  },
  {
    label: "Budget support agent",
    rule: "cost ceiling: at most 1.5¢ per completed task (plus at least 93% of the hard cases)",
    q: 93,
    cost: 1.5,
    why: "The larger model at low effort beats the smaller model at high effort here: better on the hard cases and cheaper per completed task.",
  },
];
export function TierTriangle() {
  const [i, setI] = useState(0);
  const need = NEEDS[i];
  const fails = (c: Cand) => ({ q: c.q < need.q, p95: need.p95 !== undefined && c.p95 >= need.p95, cost: need.cost !== undefined && c.cost > need.cost });
  const passing = CANDS.filter((c) => !Object.values(fails(c)).some(Boolean));
  const pick = [...passing].sort((a, b) => a.cost - b.cost)[0];
  return (
    <div>
      <p className="visual-title">Choosing a model = reading your eval results (illustrative numbers here): strike out what breaks the constraint, then <em>take the cheapest candidate left.</em></p>
      <div className="controls" style={{ marginBottom: 8 }}>
        <span className="md-ask" style={{ flexBasis: "auto" }}>Try it — pick the job:</span>
        {NEEDS.map((x, k) => (
          <button key={x.label} className={`toggle ${k === i ? "on" : ""}`} onClick={() => setI(k)} aria-pressed={k === i}>{x.label}</button>
        ))}
      </div>
      <p className="md-rule">Its binding constraint — <b>{need.rule}.</b></p>
      <div className="md-scroll">
        <table className="md-table">
          <thead>
            <tr>
              <th>Model · effort</th>
              <th className={need.q >= 90 && !need.p95 && !need.cost ? "bind" : ""}>Hard cases passed</th>
              <th className={need.p95 ? "bind" : ""}>p95 latency</th>
              <th className={need.cost ? "bind" : ""}>Cost per task done</th>
              <th>Verdict</th>
            </tr>
          </thead>
          <tbody>
            {CANDS.map((c) => {
              const f = fails(c);
              const out = f.q || f.p95 || f.cost;
              const chosen = c === pick;
              return (
                <tr key={c.name + c.effort} className={out ? "out" : chosen ? "pick" : "ok"}>
                  <td className="name">{c.name} <span className="eff">· {c.effort}</span></td>
                  <td className={f.q ? "fail" : ""}>{c.q}%</td>
                  <td className={f.p95 ? "fail" : ""}>{c.p95.toFixed(1)} s</td>
                  <td className={f.cost ? "fail" : ""}>{c.cost.toFixed(1)}¢</td>
                  <td className="verdict">
                    {out ? [f.q && "below the floor", f.p95 && "too slow", f.cost && "over budget"].filter(Boolean).join(", ") : chosen ? "→ pick: cheapest pass" : "passes, costs more"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="md-note md-fixed">→ <b>{pick.name} at {pick.effort}.</b> {need.why}</p>
    </div>
  );
}

export const registry = {
  "window-budget": { C: WindowBudget, caption: "The window must hold the whole request plus this turn's output; max_tokens is a ceiling on the output alone." },
  "effort-scale": { C: EffortScale, caption: "Lower effort is cheaper and faster; higher effort thinks and acts more. Set it explicitly, per route." },
  "tier-lineup": { C: TierLineup, caption: "Start with the smallest tier that could work and move right only when your eval says you must." },
};
