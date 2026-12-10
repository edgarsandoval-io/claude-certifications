/**
 * Domain 1 visuals. Each figure answers one question and already answers it in its default
 * state; the optional "try it" underneath lets you test the idea on a concrete case.
 */
import { useState } from "react";
import "./agents.css";

// ── Context isolation: where does the reading go? ──────
export function ContextIsolation() {
  const five = [0, 1, 2, 3, 4];
  const goal = (y: number) => (
    <g>
      <rect x="20" y={y} width="100" height="44" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
      <text x="70" y={y + 19} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--ink)">goal +</text>
      <text x="70" y={y + 33} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--ink)">constraints</text>
    </g>
  );
  return (
    <div>
      <p className="visual-title">What fills the orchestrator's context window: <em>the reports themselves, or just their results?</em></p>
      <svg viewBox="0 0 560 318" role="img" aria-label="Without subagents the orchestrator's context window is filled by five full reports. With subagents each report is read in a separate window and only a short result comes back.">
        <defs>
          <marker id="ag-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink-2)" />
          </marker>
        </defs>

        {/* without */}
        <text x="20" y="14" fontSize="13" fontWeight="600" fill="var(--ink)">Without subagents: the orchestrator's window holds all 5 reports</text>
        {goal(26)}
        {five.map((i) => (
          <g key={i}>
            <rect x={122 + i * 84} y="26" width="82" height="44" rx="6" fill="var(--bg-deep)" stroke="var(--line-strong)" strokeWidth="1.5" />
            <text x={163 + i * 84} y="53" textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">report {i + 1}</text>
          </g>
        ))}
        <rect x="17" y="23" width="526" height="50" rx="9" fill="none" stroke="var(--bad)" strokeWidth="1.5" />
        <text x="20" y="91" fontSize="12" fill="var(--bad)">Window full. The goal and constraints are buried under the reading.</text>

        <line x1="20" y1="106" x2="540" y2="106" stroke="var(--line)" />

        {/* with */}
        <text x="20" y="128" fontSize="13" fontWeight="600" fill="var(--ink)">With subagents: the orchestrator's window holds only 5 short results</text>
        {goal(140)}
        {five.map((i) => (
          <g key={i}>
            <rect x={122 + i * 58} y="140" width="56" height="44" rx="6" fill="var(--good-soft)" stroke="var(--good)" strokeWidth="1.5" />
            <text x={150 + i * 58} y="167" textAnchor="middle" fontSize="11" fill="var(--ink)">result {i + 1}</text>
          </g>
        ))}
        <rect x="412" y="140" width="128" height="44" rx="6" fill="none" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x="476" y="167" textAnchor="middle" fontSize="11" fill="var(--muted)">still free</text>
        <rect x="17" y="137" width="526" height="50" rx="9" fill="none" stroke="var(--good)" strokeWidth="1.5" />

        {five.map((i) => {
          const x = 20 + i * 106;
          return (
            <g key={i}>
              <line x1={x + 48} y1="222" x2={150 + i * 58} y2="192" stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#ag-arrow)" />
              <rect x={x} y="224" width="96" height="66" rx="8" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x={x + 48} y="239" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--ink-2)">subagent {i + 1}</text>
              <rect x={x + 6} y="244" width="84" height="17" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" />
              <text x={x + 48} y="256.5" textAnchor="middle" fontSize="10.5" fill="var(--ink)">brief</text>
              <rect x={x + 6} y="264" width="84" height="21" rx="4" fill="var(--bg-deep)" stroke="var(--line-strong)" />
              <text x={x + 48} y="278.5" textAnchor="middle" fontSize="11" fill="var(--ink-2)">report {i + 1}</text>
            </g>
          );
        })}
        <text x="20" y="310" fontSize="12" fill="var(--good)">Each subagent starts empty, reads one report, and sends back only a short result.</text>
      </svg>
    </div>
  );
}

// ── The brief is the only channel ──────────────────────
const BRIEFS = [
  {
    label: "A vague brief",
    brief: "Review this contract for risks.",
    result: "It flags clauses the customer had already accepted. Nobody told it — that fact stayed in the orchestrator's context.",
    ok: false,
  },
  {
    label: "A complete brief",
    brief: "Review this contract for risks. The customer has already accepted clauses 4 and 9 — do not flag them. Return a list: clause, risk, severity.",
    result: "It skips the accepted clauses and returns the list in the format you asked for.",
    ok: true,
  },
];

export function SubagentBrief() {
  const [i, setI] = useState(0);
  const b = BRIEFS[i];
  const stay = ["its system prompt", "the conversation so far", "tool results so far"];
  return (
    <div>
      <p className="visual-title">What does a subagent know when it starts? <em>Only the brief.</em></p>
      <svg className="ag-brief" viewBox="0 0 560 196" role="img" aria-label="The orchestrator's system prompt, conversation and tool results stay in its own context. Only the delegation brief is sent to the subagent, and only a result comes back.">
        <defs>
          <marker id="ag-arrow2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink-2)" />
          </marker>
        </defs>
        {/* orchestrator */}
        <rect x="8" y="8" width="212" height="180" rx="10" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="1.5" />
        <text x="22" y="30" fontSize="13" fontWeight="600" fill="var(--ink)">Orchestrator's context</text>
        <text x="22" y="50" fontSize="11" fill="var(--muted)">stays here — never sent:</text>
        {stay.map((s, k) => (
          <g key={s}>
            <rect x="22" y={60 + k * 40} width="184" height="30" rx="5" fill="var(--bg-deep)" stroke="var(--line-strong)" />
            <text x="114" y={79.5 + k * 40} textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">{s}</text>
          </g>
        ))}
        {/* arrows */}
        <line x1="224" y1="75" x2="334" y2="75" stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#ag-arrow2)" />
        <text x="280" y="66" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--accent-ink)">the brief</text>
        <line x1="336" y1="135" x2="226" y2="135" stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#ag-arrow2)" />
        <text x="280" y="153" textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">short result</text>
        {/* subagent */}
        <rect x="340" y="8" width="212" height="180" rx="10" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="1.5" />
        <text x="354" y="30" fontSize="13" fontWeight="600" fill="var(--ink)">Subagent's context</text>
        <text x="354" y="50" fontSize="11" fill="var(--muted)">starts empty, then holds:</text>
        <rect x="354" y="60" width="184" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
        <text x="446" y="79.5" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--ink)">the brief you wrote</text>
        <rect x="354" y="100" width="184" height="30" rx="5" fill="var(--bg-deep)" stroke="var(--line-strong)" />
        <text x="446" y="119.5" textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">its own system prompt + tools</text>
        <rect x="354" y="140" width="184" height="30" rx="5" fill="none" stroke="var(--line-strong)" strokeDasharray="4 3" />
        <text x="446" y="159.5" textAnchor="middle" fontSize="11.5" fill="var(--muted)">what it reads while working</text>
      </svg>
      <div className="ag-try">
        <p className="visual-title" style={{ marginBottom: 10 }}>Try it — send the subagent:</p>
        <div className="controls">
          {BRIEFS.map((x, k) => (
            <button key={x.label} className={`toggle ${k === i ? "on" : ""}`} onClick={() => setI(k)} aria-pressed={k === i}>
              {x.label}
            </button>
          ))}
        </div>
        <dl className="ag-facts">
          <dt>Brief</dt>
          <dd><span className="ag-quote">{b.brief}</span></dd>
          <dt>Result</dt>
          <dd className={b.ok ? "ag-good" : "ag-bad"}>{b.result}</dd>
        </dl>
      </div>
    </div>
  );
}

// ── Runtime split: who runs each part? ─────────────────
type Owner = "you" | "anthropic";
const LAYERS: { name: string; what: string; self: [Owner, string]; man: [Owner, string] }[] = [
  { name: "The model", what: "generates each response", self: ["anthropic", ""], man: ["anthropic", ""] },
  { name: "The agent loop", what: "call the model, run its tool, repeat", self: ["you", ""], man: ["anthropic", ""] },
  { name: "Tool execution + sandbox", what: "where bash, file and code tools run", self: ["you", "your machines, your isolation"], man: ["anthropic", "a container per session"] },
  { name: "Sessions + state", what: "history, resuming a run later", self: ["you", ""], man: ["anthropic", "persisted; events streamed"] },
  { name: "Scaling + uptime", what: "keeping it running under load", self: ["you", ""], man: ["anthropic", ""] },
];

function Cell({ o }: { o: [Owner, string] }) {
  return (
    <div className={`ag-cell ${o[0]}`}>
      <b>{o[0] === "you" ? "You" : "Anthropic"}</b>
      {o[1] && <span>{o[1]}</span>}
    </div>
  );
}

export function RuntimeSplit() {
  return (
    <div>
      <p className="visual-title">An agent has five parts. <em>Who runs each one?</em></p>
      <div className="ag-grid" role="table" aria-label="Who runs each part of an agent: self-hosted harness versus managed runtime">
        <div className="ag-head" />
        <div className="ag-head"><b>Self-hosted harness</b><span>Agent SDK or your own loop</span></div>
        <div className="ag-head"><b>Managed runtime</b><span>Claude Managed Agents</span></div>
        {LAYERS.map((l) => (
          <div className="ag-row" key={l.name} role="row">
            <div className="ag-layer"><b>{l.name}</b><span>{l.what}</span></div>
            <Cell o={l.self} />
            <Cell o={l.man} />
          </div>
        ))}
      </div>
      <p className="ag-note">Managed: you still write the agent configuration (stored and versioned), and the container can run in your own infrastructure with a self-hosted sandbox.</p>
    </div>
  );
}

export const registry = {
  "subagent-brief": { C: SubagentBrief, caption: "The brief is the only thing that crosses over, so anything you leave out of it does not exist for the subagent." },
};
