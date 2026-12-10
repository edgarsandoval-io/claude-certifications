import { useState } from "react";
import { Curve, Frame, Link, Node, ShapeLegend, n } from "./shapes";
import "./loop.css";

const note = { fontSize: 10.5, fill: "var(--muted)" } as const;
const mono = { fontSize: 10.5, fill: "var(--ink-2)", fontFamily: "var(--font-mono)" } as const;

// ── Day 2 · the loop that query() runs ─────────────────
export function AgentLoop() {
  const prompt = n(150, 28, 130, 34);
  const model = n(150, 122, 164, 52);
  const perm = n(468, 122, 176, 52);
  const run = n(468, 232, 176, 52);
  const result = n(150, 262, 176, 42);
  return (
    <div>
      <p className="visual-title">
        What <code>query()</code> runs for you: <em>the model asks for a tool, the SDK runs it, and the result goes back — again and again.</em>
      </p>
      <div className="lp-diagram">
        <Frame w={600} h={292} label="The agent loop: the model asks for a tool, the SDK checks permissions and runs it, the result goes back to the model; when no tool is needed the run ends with a result message">
          <Node at={prompt} kind="io" label="Your prompt" />
          <Link a={prompt} b={model} />
          <Node at={model} kind="llm" label="Model" sub="answers, or asks for a tool" />
          <Link a={model} b={perm} label="asks for a tool" />
          <text x="306" y="139" textAnchor="middle" {...mono}>tool_use</text>
          <Node at={perm} kind="code" label="permission check" sub="is this call allowed?" />
          <Link a={perm} b={run} label="allowed" />
          <Node at={run} kind="code" label="run the tool" sub="the SDK does it for you" />
          <Curve d="M378 232 C 300 232, 232 214, 214 154" />
          <text x="250" y="180" textAnchor="start" {...note}>the result (tool_result) is added to the</text>
          <text x="250" y="194" textAnchor="start" {...note}>context, and the model goes again</text>
          <Link a={model} b={result} />
          <text x="140" y="190" textAnchor="end" {...note}>no tool needed,</text>
          <text x="140" y="204" textAnchor="end" {...note}>or a cap was hit</text>
          <Node at={result} kind="io" label="result message" sub="says how the run ended" />
        </Frame>
      </div>
      <ShapeLegend />
    </div>
  );
}

// ── Day 2 · what your code receives from query() ───────
type Msg = { type: string; says: string; tone?: "good" | "bad" };
const RUN_START: Msg[] = [
  { type: "system · init", says: "The run starts." },
  { type: "assistant", says: "Turn 1 — the model asks for a tool: Write README.md." },
  { type: "user", says: "The tool's result, added to the context for the model to read." },
];
const RUNS: Record<"enough" | "one", { label: string; rest: Msg[]; verdict: string }> = {
  enough: {
    label: "maxTurns: 5",
    rest: [
      { type: "assistant", says: "Turn 2 — the model answers in text. No more tools needed." },
      { type: "result · success", says: "The run finished by itself. num_turns: 2.", tone: "good" },
    ],
    verdict: "The last message is always result. Here its subtype is success, so the work is done.",
  },
  one: {
    label: "maxTurns: 1",
    rest: [{ type: "result · error_max_turns", says: "The turn cap stopped the run before the model could finish.", tone: "bad" }],
    verdict: "The file was written, but the model never got to finish. Only the result subtype tells you that — so check it before you report success.",
  },
};

export function QueryMessages() {
  const [k, setK] = useState<"enough" | "one">("enough");
  const r = RUNS[k];
  return (
    <div>
      <p className="visual-title">
        What your code receives from <code>query()</code>: one message per step — <em>and the last one says how the run ended.</em>
      </p>
      <div className="lp-pick">
        <span>Same task, with a turn cap of:</span>
        <div className="seg">
          {(["enough", "one"] as const).map((x) => (
            <button key={x} className={x === k ? "on" : ""} onClick={() => setK(x)}>{RUNS[x].label}</button>
          ))}
        </div>
      </div>
      <div style={{ minHeight: 252 }}>
        <ol className="lp-rows lp-msgs">
          {[...RUN_START, ...r.rest].map((m, i) => (
            <li key={`${k}-${i}`} className={`lp-row ${m.tone ?? ""}`}>
              <span className="lp-mono">{m.type}</span>
              <span>{m.says}</span>
            </li>
          ))}
        </ol>
        <p className="lp-verdict">{r.verdict}</p>
      </div>
    </div>
  );
}

// ── Day 2 · permission pipeline ────────────────────────
type Call = "bash-rm" | "write-env" | "write-readme" | "bash-test" | "bash-curl";
type Mode = "default" | "acceptEdits" | "dontAsk" | "bypassPermissions";
const CALLS: Record<Call, string> = {
  "bash-rm": "rm -rf build",
  "write-env": "Write .env",
  "write-readme": "Write README.md",
  "bash-test": "npm test",
  "bash-curl": "curl example.com",
};
const MODES: Mode[] = ["default", "acceptEdits", "dontAsk", "bypassPermissions"];
const STAGES: { name: string; what: (m: Mode) => string }[] = [
  { name: "Hooks", what: () => "Your code. Here: deny any write to .env" },
  { name: "Deny rules", what: () => "Here: Bash(rm *) is blocked" },
  { name: "Ask rules", what: () => "Would force a prompt. Here: none" },
  { name: "Permission mode", what: (m) => `Here: ${m}` },
  { name: "Allow rules", what: () => "Here: Bash(npm test *) is pre-approved" },
  { name: "canUseTool", what: () => "Your callback, if nothing above decided" },
];
type Outcome = "allow" | "deny" | "ask" | "deny-noask";

function decide(call: Call, mode: Mode): { at: number; outcome: Outcome; why: string } {
  if (call === "write-env") return { at: 0, outcome: "deny", why: "Your PreToolUse hook returns deny. Nothing later can override it." };
  if (call === "bash-rm") return { at: 1, outcome: "deny", why: "It matches the deny rule Bash(rm *). Deny rules hold in every mode — even bypassPermissions." };
  if (mode === "bypassPermissions") return { at: 3, outcome: "allow", why: "bypassPermissions approves it. Only hooks, deny rules and ask rules stood in the way." };
  if (mode === "acceptEdits" && call === "write-readme") return { at: 3, outcome: "allow", why: "acceptEdits auto-approves file edits inside the working directory." };
  if (call === "bash-test") return { at: 4, outcome: "allow", why: "It matches the allow rule Bash(npm test *), so it is pre-approved." };
  if (mode === "dontAsk") return { at: 5, outcome: "deny-noask", why: "Nothing approved it, and dontAsk never prompts: the call is denied without calling canUseTool." };
  return { at: 5, outcome: "ask", why: "Nothing decided earlier, so your canUseTool callback (or a human prompt) decides." };
}

export function PermissionPipeline() {
  const [call, setCall] = useState<Call>("bash-rm");
  const [mode, setMode] = useState<Mode>("acceptEdits");
  const d = decide(call, mode);
  const tone = d.outcome === "allow" ? "good" : d.outcome === "ask" ? "warn" : "bad";
  const badge = { allow: "✓ approved here", deny: "✕ denied here", ask: "? decided here", "deny-noask": "✕ denied, not asked" }[d.outcome];
  return (
    <div>
      <p className="visual-title">
        A tool call passes through six checks. <em>The first check that decides ends it.</em>
      </p>
      <div className="lp-pick">
        <span>The model asks for:</span>
        <div className="seg">
          {(Object.keys(CALLS) as Call[]).map((c) => (
            <button key={c} className={c === call ? "on" : ""} onClick={() => setCall(c)} aria-pressed={c === call}>{CALLS[c]}</button>
          ))}
        </div>
      </div>
      <div className="lp-pick">
        <span>Permission mode:</span>
        <div className="seg">
          {MODES.map((m) => (
            <button key={m} className={m === mode ? "on" : ""} onClick={() => setMode(m)} aria-pressed={m === mode}>{m}</button>
          ))}
        </div>
      </div>
      <ol className="lp-rows lp-pipe">
        {STAGES.map((s, i) => (
          <li key={s.name} className={`lp-row ${i === d.at ? tone : i > d.at ? "dim" : ""}`}>
            <span className="num">{i + 1}</span>
            <b>{s.name}</b>
            <span>{s.what(mode)}</span>
            <span className="lp-badge">{i < d.at ? "no decision ↓" : i === d.at ? badge : "not reached"}</span>
          </li>
        ))}
      </ol>
      <p className="lp-verdict" style={{ minHeight: "3.1em" }}>{d.why}</p>
    </div>
  );
}

// ── Day 2 · where hooks run ────────────────────────────
export function HookFlow() {
  const model = n(78, 96, 128, 50);
  const pre = n(250, 96, 132, 50);
  const tool = n(412, 96, 112, 50);
  const post = n(562, 96, 132, 50);
  return (
    <div>
      <p className="visual-title">
        A hook is your code. The harness runs it at a fixed moment, <em>every time — the model cannot skip it.</em>
      </p>
      <div className="lp-diagram" style={{ maxWidth: 640 }}>
        <Frame w={640} h={186} label="A tool call passes through a PreToolUse hook before the tool runs and a PostToolUse hook after it. If the PreToolUse hook denies, the tool never runs and the reason goes back to the model.">
          <text x="250" y="24" textAnchor="middle" {...note}>before the tool: block destructive</text>
          <text x="250" y="38" textAnchor="middle" {...note}>commands, protect secrets</text>
          <text x="562" y="24" textAnchor="middle" {...note}>after the tool: run the</text>
          <text x="562" y="38" textAnchor="middle" {...note}>formatter, write the audit log</text>
          <line x1="250" y1="44" x2="250" y2="66" stroke="var(--line-strong)" strokeWidth="1" />
          <line x1="562" y1="44" x2="562" y2="66" stroke="var(--line-strong)" strokeWidth="1" />
          <Node at={model} kind="llm" label="Model" sub="asks for a tool" />
          <Link a={model} b={pre} />
          <Node at={pre} kind="code" label="PreToolUse" sub="your hook" />
          <Link a={pre} b={tool} />
          <Node at={tool} kind="code" label="tool runs" />
          <Link a={tool} b={post} />
          <Node at={post} kind="code" label="PostToolUse" sub="your hook" />
          <Curve d="M250 123 C 250 162, 78 162, 78 128" />
          <text x="30" y="178" textAnchor="start" {...note}>if the hook denies: the tool never runs, and the model is told why</text>
          <text x="331" y="88" textAnchor="middle" {...note}>ok</text>
        </Frame>
      </div>
      <ShapeLegend />
    </div>
  );
}

// ── Day 2 · single-message vs streaming input ──────────
export function InputModes() {
  const p = n(74, 52, 128, 34), runA = n(300, 52, 170, 44), res = n(520, 52, 110, 34);
  const m1 = n(74, 142, 128, 34), m2 = n(266, 142, 176, 34), m3 = n(488, 142, 128, 34);
  const session = { x: 300, y: 216, w: 580, h: 46 };
  return (
    <div>
      <p className="visual-title">
        Two ways to feed <code>query()</code>: <em>one prompt and it is over, or a session that stays open for more.</em>
      </p>
      <div className="lp-diagram">
        <Frame w={600} h={246} label="Single-message input: one string prompt, one agent run, one result. Streaming input: one long-lived session that keeps receiving messages, images and control calls such as interrupt.">
          <text x="10" y="16" fontSize="12" fontWeight="600" fill="var(--ink)">Single-message input — the prompt is a string</text>
          <Node at={p} kind="io" label="one prompt" />
          <Link a={p} b={runA} />
          <Node at={runA} kind="llm" label="agent run" sub="one task" />
          <Link a={runA} b={res} />
          <Node at={res} kind="io" label="result" />
          <line x1="10" y1="92" x2="590" y2="92" stroke="var(--line)" strokeWidth="1" />
          <text x="10" y="112" fontSize="12" fontWeight="600" fill="var(--ink)">Streaming input — the prompt is a stream of messages</text>
          <Node at={m1} kind="io" label="message 1" />
          <Node at={m2} kind="io" label="message 2 + an image" />
          <Node at={m3} kind="io" label="interrupt()" />
          {[m1, m2, m3].map((m) => (
            <line key={m.x} x1={m.x} y1={m.y + 19} x2={m.x} y2={session.y - 28} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
          ))}
          <text x="170" y="176" textAnchor="middle" {...note}>later…</text>
          <text x="378" y="176" textAnchor="middle" {...note}>any time</text>
          <Node at={session} kind="llm" label="one long-lived session" sub="stays open and remembers the conversation" />
        </Frame>
      </div>
    </div>
  );
}

// ── Day 3 · loop termination ───────────────────────────
type Next = "again" | "good" | "warn" | "bad";
const REASONS: { id: string; means: string; action: string; next: Next; badge: string }[] = [
  { id: "tool_use", means: "The model wants tools run.", action: "Run every call. Send all results back in one user message.", next: "again", badge: "↻ call again" },
  { id: "pause_turn", means: "A server tool paused a long turn.", action: "Append the assistant turn, then re-send.", next: "again", badge: "↻ call again" },
  { id: "end_turn", means: "The model is finished.", action: "Deliver the answer.", next: "good", badge: "■ stop: done" },
  { id: "max_tokens", means: "The output was cut off.", action: "Never run a tool call from it. Raise max_tokens and re-issue.", next: "warn", badge: "■ not an answer" },
  { id: "refusal", means: "The model declined.", action: "Don't run that turn's tools.", next: "bad", badge: "■ stop" },
];

export function LoopTermination() {
  return (
    <div>
      <p className="visual-title">
        After every response, your loop reads <code>stop_reason</code> and takes one branch: <em>call the model again, or stop.</em>
      </p>
      <ol className="lp-rows lp-stop">
        <li className="lp-row lp-head">
          <span>stop_reason</span>
          <span>It means</span>
          <span>Your loop does</span>
          <span style={{ justifySelf: "end" }}>Then</span>
        </li>
        {REASONS.map((r) => (
          <li key={r.id} className="lp-row">
            <span className="lp-mono" style={{ color: "var(--ink)" }}>{r.id}</span>
            <span>{r.means}</span>
            <span>{r.action}</span>
            <span className={`lp-badge ${r.next}`}>{r.badge}</span>
          </li>
        ))}
        <li className="lp-row cap">
          <b>your own cap</b>
          <span>Your turn or budget limit was hit.</span>
          <span>Report the run as incomplete, never as an answer.</span>
          <span className="lp-badge bad">■ stop: incomplete</span>
        </li>
      </ol>
      <p className="lp-note">
        Also possible: <span className="lp-mono">stop_sequence</span>, <span className="lp-mono">model_context_window_exceeded</span> — one branch each.
      </p>
    </div>
  );
}

// ── Days 3 & 12 · what fills the context window ────────
type SegKind = "rules" | "msgs" | "old" | "recent" | "summary";
type Seg = { k: SegKind; pct: number; name: string };
const FULL: Seg[] = [
  { k: "rules", pct: 8, name: "instructions" },
  { k: "msgs", pct: 20, name: "conversation" },
  { k: "old", pct: 56, name: "old tool results" },
  { k: "recent", pct: 14, name: "recent tool results" },
];
const LEVERS: { id: string; name: string; segs: Seg[]; does: string; loses: string }[] = [
  {
    id: "prune",
    name: "Prune tool output",
    segs: [FULL[0], FULL[1], { k: "old", pct: 5, name: "placeholders for cleared results" }, FULL[3]],
    does: "Clear old tool results that no longer matter, and return only the fields the model needs.",
    loses: "Only raw tool output. The conversation and its decisions stay word for word.",
  },
  {
    id: "compact",
    name: "Compact",
    segs: [FULL[0], { k: "summary", pct: 6, name: "summary of earlier turns" }, { k: "msgs", pct: 4, name: "latest conversation" }, FULL[3]],
    does: "Summarize the earlier turns into a short record of decisions and state. The thread continues.",
    loses: "The exact wording of earlier turns, and anything the summary left out.",
  },
  {
    id: "isolate",
    name: "Isolate in subagents",
    segs: [FULL[0], FULL[1], { k: "recent", pct: 12, name: "short results from subagents" }],
    does: "Noisy, bounded work runs in a subagent's own fresh context. Only its short result comes back.",
    loses: "The subagent sees only what you put in its brief, not this history.",
  },
  {
    id: "fresh",
    name: "Fresh session + handoff",
    segs: [FULL[0], { k: "summary", pct: 5, name: "handoff summary" }],
    does: "Start over with a concise summary of goals, decisions and open items.",
    loses: "Everything that is not in the handoff. That is the point when the old history is what misleads the model.",
  },
];
const total = (s: Seg[]) => s.reduce((a, b) => a + b.pct, 0);

function WindowBar({ segs }: { segs: Seg[] }) {
  return (
    <>
      <div className="lp-bar" role="img" aria-label={segs.map((s) => `${s.name} ${s.pct}%`).join(", ")}>
        {segs.map((s) => (
          <div key={s.name} className={`lp-seg lp-k-${s.k}`} style={{ width: `${s.pct}%` }} />
        ))}
      </div>
      <div className="lp-legend">
        {segs.map((s) => (
          <span key={s.name}><i className={`lp-sw lp-k-${s.k}`} />{s.name} {s.pct}%</span>
        ))}
      </div>
    </>
  );
}

export function ContextFill() {
  const [i, setI] = useState(0);
  const l = LEVERS[i];
  return (
    <div>
      <p className="visual-title">
        A long session fills the context window, <em>mostly with old tool results.</em>
      </p>
      <div className="lp-bar-label">
        The context window after a long session (illustrative sizes)
        <span className="full">{total(FULL)}% full</span>
      </div>
      <WindowBar segs={FULL} />
      <p className="lp-try">Four ways to get the space back — pick one:</p>
      <div className="seg" style={{ flexWrap: "wrap" }}>
        {LEVERS.map((x, k) => (
          <button key={x.id} className={k === i ? "on" : ""} onClick={() => setI(k)}>{x.name}</button>
        ))}
      </div>
      <div className="lp-bar-label">
        After: {l.name.toLowerCase()}
        <span className="ok">{total(l.segs)}% full</span>
      </div>
      <div style={{ minHeight: 60 }}><WindowBar segs={l.segs} /></div>
      <dl className="lp-facts" style={{ minHeight: 84, alignContent: "start" }}>
        <dt>What it does</dt>
        <dd>{l.does}</dd>
        <dt>What you lose</dt>
        <dd>{l.loses}</dd>
      </dl>
    </div>
  );
}

// ── Day 3 · memory is not context ──────────────────────
export function MemoryVsContext() {
  const c1 = n(140, 70, 200, 50), c2 = n(460, 70, 200, 50), store = n(300, 180, 240, 50);
  return (
    <div>
      <p className="visual-title">
        Context lives inside one session and ends with it. <em>Memory is a store outside the model that the next session reads.</em>
      </p>
      <div className="lp-diagram">
        <Frame w={600} h={214} label="Two sessions, each with its own context. Nothing carries over between them by itself. Session 1 writes what it learned to an external memory store; session 2 reads it at the start.">
          <text x="140" y="28" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">Session 1</text>
          <text x="460" y="28" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">Session 2 (a new one)</text>
          <Node at={c1} kind="llm" label="Context" sub="what the model sees right now" />
          <Node at={c2} kind="llm" label="Context" sub="starts empty" />
          <line x1="250" y1="70" x2="350" y2="70" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="2 5" />
          <text x="300" y="60" textAnchor="middle" {...note}>nothing carries</text>
          <text x="300" y="88" textAnchor="middle" {...note}>over by itself</text>
          <line x1="140" y1="97" x2="205" y2="150" stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
          <line x1="395" y1="153" x2="458" y2="102" stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
          <text x="156" y="132" textAnchor="end" {...note}>writes what it learned</text>
          <text x="444" y="132" textAnchor="start" {...note}>reads it at the start</text>
          <Node at={store} kind="code" label="memory store" sub="files or a database, outside the model" />
        </Frame>
      </div>
    </div>
  );
}

export const registry = {
  "query-messages": { C: QueryMessages, caption: "The result message's subtype, not the model's text, tells you whether the run really finished." },
  "hook-flow": { C: HookFlow, caption: "A prompt asks the model to do something; a hook makes it happen, or stops it, in code." },
  "input-modes": { C: InputModes, caption: "Conversations, images and interrupting all need the session that stays open: streaming input." },
  "memory-vs-context": { C: MemoryVsContext, caption: "Forgets between sessions: add memory. Forgets inside a session: manage the context." },
};
