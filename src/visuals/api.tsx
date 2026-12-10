/**
 * Domain 2 & 5 visuals: the request, the tool round trip, the stream, the cache, errors, and the bill.
 * Each figure answers one question, stated in its title, and reads without touching a control.
 * Same shape language as shapes.tsx: filled rounded = the model, dashed square = your code, pill = data.
 */
import { useState, type ReactNode } from "react";
import "./api.css";

const C = ({ children }: { children: ReactNode }) => <code className="api-c">{children}</code>;
const Title = ({ children }: { children: ReactNode }) => <p className="visual-title">{children}</p>;
const Say = ({ children, tone }: { children: ReactNode; tone?: "bad" | "good" }) => (
  <p className={`api-say ${tone ?? ""}`}>{children}</p>
);

function Pick<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="api-try">
      <span className="api-try-label">{label}</span>
      <div className="controls">
        {options.map(([id, text]) => (
          <button key={id} className={`toggle ${id === value ? "on" : ""}`} onClick={() => onChange(id)} aria-pressed={id === value}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Sequence diagram: who sends what to whom, top to bottom ─────────────
type Step =
  | { to: "claude" | "code"; label: ReactNode; payload?: ReactNode; bad?: boolean }
  | { at: "code" | "claude"; label: ReactNode; payload?: ReactNode };

function Seq({ steps, right = "Claude", rightSub = "the model, behind the API", compact }: { steps: Step[]; right?: string; rightSub?: string; compact?: boolean }) {
  return (
    <div className={`api-seq ${compact ? "compact" : ""}`}>
      <div className="api-seq-heads">
        <div className="api-actor code">your code</div>
        <div className="api-actor llm">
          {right}
          {rightSub && <small>{rightSub}</small>}
        </div>
      </div>
      <div className="api-seq-body">
        {steps.map((s, i) =>
          "to" in s ? (
            <div key={i} className={`api-msg ${s.to === "claude" ? "right" : "left"} ${s.bad ? "bad" : ""}`}>
              <div className="api-msg-label">
                <span className="api-n">{i + 1}</span>
                <span>{s.label}</span>
              </div>
              <div className="api-msg-arrow" />
              {s.payload && <div className="api-msg-payload">{s.payload}</div>}
            </div>
          ) : (
            <div key={i} className={`api-self ${s.at}`}>
              <div className="api-msg-label">
                <span className="api-n">{i + 1}</span>
                <span>{s.label}</span>
              </div>
              {s.payload && <div className="api-msg-payload">{s.payload}</div>}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

const Id = ({ k }: { k: 1 | 2 }) => <span className={`api-id k${k}`}>toolu_0{k}</span>;

// ── Day 4 · anatomy of a request ───────────────────────
const ANATOMY: [string, ReactNode?][] = [
  ["POST /v1/messages"],
  ["{"],
  ['  "model": "claude-…",', "which model answers"],
  ['  "max_tokens": 1024,', "hard cap on the output (thinking counts toward it)"],
  ['  "system": "You are a support agent…",', "your instructions — a top-level field, not a message"],
  ['  "messages": [', "the conversation so far, starting with a user turn"],
  ['    { "role": "user",      "content": "Where is my order?" },'],
  ['    { "role": "assistant", "content": [ … ] },', "content: a string, or a list of typed blocks"],
  ['    { "role": "user",      "content": "It is order 1234." }'],
  ["  ]"],
  ["}"],
];
export function RequestAnatomy() {
  return (
    <div>
      <Title>One request to the Messages API: <em>four core fields.</em></Title>
      <div className="api-anatomy">
        {ANATOMY.map(([code, note], i) => (
          <div key={i} className={`api-anatomy-row ${note ? "noted" : ""}`}>
            <pre>{code}</pre>
            {note && <span className="api-note">← {note}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Day 4 · stateless ──────────────────────────────────
export function StatelessResend() {
  const turns = ["user: question 1", "assistant: answer 1", "user: question 2", "assistant: answer 2", "user: question 3"];
  return (
    <div>
      <Title>The API remembers nothing. <em>Every request resends the whole conversation.</em></Title>
      <div className="api-stateless">
        {[1, 3, 5].map((count, r) => (
          <div key={count} className="api-stateless-col">
            <span className="api-col-head">Request {r + 1} sends</span>
            {turns.slice(0, count).map((t, i) => (
              <span key={t} className={`api-turn ${t.startsWith("assistant") ? "llm" : "io"} ${i === count - 1 ? "new" : ""}`}>
                {t}
                <small>{i === count - 1 ? "new" : "sent again"}</small>
              </span>
            ))}
          </div>
        ))}
      </div>
      <Say>Leave a turn out and, for Claude, it never happened.</Say>
    </div>
  );
}

// ── Day 4 / Day 16 · tool round trip ───────────────────
type RoundtripCase = "one" | "two" | "fail" | "split";
export function ToolRoundtrip() {
  const [v, setV] = useState<RoundtripCase>("one");
  const two = v === "two" || v === "split";
  const steps: Step[] = [
    {
      to: "claude",
      label: <><b>Request 1</b> — the question, plus a description of each tool</>,
      payload: (
        <>
          tools: [{"{"} name: "get_weather", description, input_schema {"}"}]
          <br />
          messages: [ user: "{two ? "Weather in Paris and Rome?" : "Weather in Paris?"}" ]
        </>
      ),
    },
    {
      to: "code",
      label: <><b>Claude asks for a tool</b> instead of answering — <C>stop_reason: "tool_use"</C></>,
      payload: (
        <>
          tool_use <Id k={1} /> get_weather({"{"} city: "Paris" {"}"})
          {two && <><br />tool_use <Id k={2} /> get_weather({"{"} city: "Rome" {"}"})</>}
        </>
      ),
    },
    {
      at: "code",
      label: <><b>Your code runs {two ? "both calls" : "the tool"}.</b> Claude never runs anything.</>,
      payload:
        v === "fail" ? <>get_weather("Paris") → throws: service down</> : two ? <>Paris → "18°C" · Rome → "24°C" (concurrently, if you like)</> : <>get_weather("Paris") → "18°C"</>,
    },
    {
      to: "claude",
      bad: v === "split",
      label: <><b>Request 2</b> — everything so far, plus {two ? "the results" : "the result"}</>,
      payload:
        v === "split" ? (
          <>
            messages: [ user, assistant (exactly as received),
            <br />
            user: [ tool_result <Id k={1} /> "18°C" ], <span className="api-x">✗ split in two messages</span>
            <br />
            user: [ tool_result <Id k={2} /> "24°C" ] ]
          </>
        ) : (
          <>
            messages: [ user, assistant (exactly as received),
            <br />
            user: [ tool_result <Id k={1} /> {v === "fail" ? <>is_error: true "Weather service is down, try later"</> : <>"18°C"</>}
            {two && <>, tool_result <Id k={2} /> "24°C"</>} ] ]
          </>
        ),
    },
    {
      to: "code",
      label: <><b>Now Claude answers</b> — <C>stop_reason: "end_turn"</C></>,
      payload: (
        <>
          text: "{v === "fail" ? "I can't reach the weather service right now." : two ? "Paris 18°C, Rome 24°C." : "It's 18°C in Paris."}"
        </>
      ),
    },
  ];
  const say: Record<RoundtripCase, ReactNode> = {
    one: <>The result carries the <b>same id</b> as the call (<C>tool_use_id</C> = <C>toolu_01</C>). That is how Claude matches answers to requests.</>,
    two: <>Claude may ask for several tools in one turn. Run them all, then return <b>all results in one user message</b>, each with its own id.</>,
    fail: <>A failed call is <b>still answered</b>: a <C>tool_result</C> with <C>is_error: true</C> and a message Claude can act on. Never drop it.</>,
    split: <>One message per result is the classic bug: Claude learns to stop calling tools in parallel. Put every result in <b>one</b> user message.</>,
  };
  return (
    <div className="api-roundtrip">
      <Title>One tool call takes two requests: <em>Claude asks, your code runs it.</em></Title>
      <Pick
        label="Try it:"
        value={v}
        onChange={setV}
        options={[
          ["one", "One tool call"],
          ["two", "Two calls at once"],
          ["fail", "The tool fails"],
          ["split", "Bug: one message per result"],
        ]}
      />
      <Seq steps={steps} />
      <Say tone={v === "split" ? "bad" : undefined}>{say[v]}</Say>
    </div>
  );
}

// ── Day 4 · tool_choice ────────────────────────────────
const CHOICES: { v: string; means: string; forced: boolean }[] = [
  { v: "auto", means: "Claude decides whether to call a tool (the default)", forced: false },
  { v: "any", means: "Claude must call some tool", forced: true },
  { v: "tool + name", means: "Claude must call that one tool", forced: true },
  { v: "none", means: "Claude may not call tools", forced: false },
];
export function ToolChoiceMatrix() {
  return (
    <div>
      <Title><C>tool_choice</C> has four values. The two that <em>force a call</em> are rejected by some models.</Title>
      <div className="api-table api-choice">
        <div className="api-tr head">
          <span>tool_choice</span>
          <span>what it means</span>
          <span>Opus 5.5 · Sonnet 5.5 · Fable 5.1 / 5.2</span>
          <span>Opus 5 · Sonnet 5 · Haiku 5.5</span>
        </div>
        {CHOICES.map((c) => (
          <div key={c.v} className="api-tr">
            <span><C>{c.v}</C></span>
            <span>{c.means}</span>
            <span className={c.forced ? "api-bad" : "api-good"}>{c.forced ? "✗ returns 400" : "✓ works"}</span>
            <span className="api-good">✓ works</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Day 4 · client tool vs server tool ─────────────────
export function ClientVsServerTool() {
  return (
    <div>
      <Title>Two kinds of tool. The difference: <em>who runs it?</em></Title>
      <div className="api-two">
        <div className="api-panel">
          <h4>Client tool — your code runs it</h4>
          <Seq
            compact
            rightSub=""
            steps={[
              { to: "claude", label: "request + your tool definitions" },
              { to: "code", label: <><C>tool_use</C> — “please run this”</> },
              { at: "code", label: "you run the tool" },
              { to: "claude", label: <>second request with the <C>tool_result</C></> },
              { to: "code", label: "the answer" },
            ]}
          />
          <p className="api-foot"><b>2 requests.</b> You send a <C>tool_result</C>.</p>
        </div>
        <div className="api-panel">
          <h4>Server tool — Anthropic runs it</h4>
          <Seq
            compact
            right="Claude + Anthropic"
            rightSub=""
            steps={[
              { to: "claude", label: <>request + <C>{'{ type: "web_search_…" }'}</C></> },
              { at: "claude", label: "Anthropic runs the search, in a loop if needed" },
              { to: "code", label: "one response that already holds everything", payload: <>server_tool_use<br />web_search_tool_result<br />text (the answer)</> },
            ]}
          />
          <p className="api-foot"><b>1 request.</b> You never send a <C>tool_result</C>.</p>
        </div>
      </div>
    </div>
  );
}

// ── Day 4 · stop reasons ───────────────────────────────
const STOPS: [string, string, string][] = [
  ["end_turn", "Claude is done.", "Use the answer."],
  ["tool_use", "Claude wants client tools run.", "Run them and send the results."],
  ["pause_turn", "A server-tool loop hit its iteration limit.", "Resume: append the turn as-is and send again."],
  ["max_tokens", "The output cap was hit — the output is truncated.", "Never execute a cut-off tool call."],
  ["stop_sequence", "One of your stop_sequences matched.", "The matched text is not in the output; read stop_sequence."],
  ["refusal", "Claude declined.", "Read stop_details."],
  ["model_context_window_exceeded", "The context window is full.", "A different limit from max_tokens."],
];
export function StopReasons() {
  return (
    <div>
      <Title>Every response ends with one <C>stop_reason</C>. <em>It tells your code which branch to take.</em></Title>
      <div className="api-table api-stops">
        <div className="api-tr head">
          <span>stop_reason</span>
          <span>why Claude stopped</span>
          <span>what your code does</span>
        </div>
        {STOPS.map(([k, why, act]) => (
          <div key={k} className="api-tr">
            <span><C>{k}</C></span>
            <span>{why}</span>
            <span>{act}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Day 5 · the stream, event by event ─────────────────
const BLOCKS: [string, string][] = [
  ["thinking", "thinking_delta"],
  ["text", "text_delta"],
  ["tool_use", "input_json_delta"],
  ["tool_use", "input_json_delta"],
];
export function SseTimeline() {
  const [bug, setBug] = useState<"ok" | "bug">("ok");
  const cut = bug === "bug";
  return (
    <div>
      <Title>A streamed response is a list of events. <em>Only <C>message_stop</C> ends it.</em></Title>
      <Pick
        label="Your client stops reading at:"
        value={bug}
        onChange={setBug}
        options={[
          ["ok", "message_stop (correct)"],
          ["bug", "the first content_block_stop (bug)"],
        ]}
      />
      <div className="api-sse">
        <span className="api-sse-time">time ↓</span>
        <div className="api-sse-row">
          <span className="api-ev">message_start</span>
          <span className="api-note">opens the response: id, model, input usage</span>
        </div>
        {BLOCKS.map(([type, delta], i) => (
          <div key={i} className={`api-sse-block ${cut && i > 0 ? "lost" : ""}`}>
            <span className="api-sse-block-name">block {i} · {type}</span>
            <div className="api-sse-chain">
              <span className="api-ev">content_block_start</span>
              <i>→</i>
              <span className="api-ev">{delta} × N</span>
              <i>→</i>
              <span className={`api-ev ${cut && i === 0 ? "cut" : ""}`}>content_block_stop</span>
            </div>
          </div>
        ))}
        <div className={`api-sse-row ${cut ? "lost" : ""}`}>
          <span className="api-ev">message_delta</span>
          <span className="api-note">carries <C>stop_reason</C> and the output usage</span>
        </div>
        <div className={`api-sse-row ${cut ? "lost" : ""}`}>
          <span className="api-ev end">message_stop</span>
          <span className="api-note"><b>the end</b> — exactly one per response</span>
        </div>
      </div>
      <Say tone={cut ? "bad" : undefined}>
        {cut
          ? "The client stopped at the first content_block_stop: the text and both tool calls are never read, and neither is stop_reason. The user sees a partial answer shown as complete."
          : "This response has four blocks, so four content_block_stop events — and one message_stop."}
      </Say>
    </div>
  );
}

// ── Day 5 · effort ─────────────────────────────────────
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
export function EffortDial() {
  const x = (i: number) => 70 + i * 115;
  return (
    <div>
      <Title>Effort is one dial: <em>how thorough should Claude be on this request?</em></Title>
      <svg viewBox="0 0 600 150" role="img" aria-label="The five effort levels from low to max, with the default levels marked">
        <text x={x(1)} y="16" textAnchor="middle" fontSize="11" fill="var(--ink-2)">default on Opus 5.5</text>
        <text x={x(1)} y="30" textAnchor="middle" fontSize="11" fill="var(--ink-2)">and Haiku 5.5</text>
        <line x1={x(1)} y1="36" x2={x(1)} y2="56" stroke="var(--ink-2)" strokeWidth="1.5" />
        <text x={x(2)} y="16" textAnchor="middle" fontSize="11" fill="var(--ink-2)">default on most</text>
        <text x={x(2)} y="30" textAnchor="middle" fontSize="11" fill="var(--ink-2)">current models</text>
        <line x1={x(2)} y1="36" x2={x(2)} y2="56" stroke="var(--ink-2)" strokeWidth="1.5" />
        <line x1={x(0)} y1="66" x2={x(4)} y2="66" stroke="var(--line-strong)" strokeWidth="3" strokeLinecap="round" />
        {EFFORTS.map((e, i) => (
          <g key={e}>
            <circle cx={x(i)} cy="66" r={5 + i * 1.5} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
            <text x={x(i)} y="96" textAnchor="middle" fontSize="13" fontFamily="var(--font-mono)" fill="var(--ink)">{e}</text>
          </g>
        ))}
        <text x={x(0) - 20} y="130" fontSize="11.5" fill="var(--muted)">← fewer tokens, faster</text>
        <text x={x(4) + 20} y="130" textAnchor="end" fontSize="11.5" fill="var(--muted)">more thorough, more tokens, slower →</text>
      </svg>
    </div>
  );
}

// ── Prompt bar: a request drawn in the order the API reads it ──────────
type SegState = "write" | "read" | "full";
interface Seg { name: string; size?: string; grow?: number; state?: SegState; changed?: boolean; note?: string }
const STATE_TEXT: Record<SegState, string> = { write: "written to cache", read: "read from cache", full: "full price" };
const STATE_RATE: Record<SegState, string> = { write: "1.25×", read: "≈0.1×", full: "1×" };

/** `breaks` = indexes of the segments that have a breakpoint right after them. */
function PromptBar({ label, segs, breaks, end }: { label?: ReactNode; segs: Seg[]; breaks: number[]; end?: ReactNode }) {
  return (
    <div className="api-bar-row">
      {label && <div className="api-bar-label">{label}</div>}
      <div className="api-bar">
        {segs.map((s, i) => (
          <div key={i} className="api-seg-wrap" style={{ flexGrow: s.grow ?? 1 }}>
            <div className={`api-seg ${s.state ?? "plain"} ${s.changed ? "changed" : ""}`}>
              <b>{s.name}{s.size && <small> {s.size}</small>}</b>
              {s.changed && <span className="api-changed">changed</span>}
              {s.state && <span>{STATE_TEXT[s.state]}</span>}
              {s.state && <span className="api-rate">{STATE_RATE[s.state]}</span>}
              {s.note && <span>{s.note}</span>}
            </div>
            {breaks.includes(i) && <div className="api-bp"><span>breakpoint</span></div>}
          </div>
        ))}
      </div>
      {end && <div className="api-bar-end">{end}</div>}
    </div>
  );
}

// ── Day 5 / Day 11 · caching is a prefix match ─────────
type CacheCase = "ideal" | "timestamp" | "late";
const SIZES = [3000, 2500, 18000, 300];
const NAMES: [string, string, number][] = [["tools", "3K", 1.1], ["system", "2.5K", 1.1], ["policy document", "18K", 2.2], ["question", "0.3K", 1]];
const RATE: Record<SegState, number> = { write: 1.25, read: 0.1, full: 1 };
const pct = (states: SegState[]) => Math.round((states.reduce((s, st, i) => s + SIZES[i] * RATE[st], 0) / SIZES.reduce((a, b) => a + b, 0)) * 100);

export function CachePrefix() {
  const [v, setV] = useState<CacheCase>("ideal");
  const late = v === "late";
  const first: SegState[] = late ? ["write", "write", "write", "write"] : ["write", "write", "write", "full"];
  const second: SegState[] = v === "ideal" ? ["read", "read", "read", "full"] : v === "timestamp" ? ["write", "write", "write", "full"] : ["write", "write", "write", "write"];
  const bar = (states: SegState[], changed: number | null) => NAMES.map(([name, size, grow], i) => ({ name, size, grow, state: states[i], changed: changed === i }));
  const say: Record<CacheCase, ReactNode> = {
    ideal: <>Everything before the breakpoint is byte-for-byte the same, so request 2 reads it from the cache at about a tenth of the price. Only the new question is paid in full.</>,
    timestamp: <>The first changed byte sits <b>before</b> the breakpoint, so the prefix no longer matches. Nothing is read: the whole prefix is written again — at 1.25×, dearer than no caching at all.</>,
    late: <>The breakpoint now comes <b>after</b> the question, so every request has a unique prefix. Every request pays to write, and nothing is ever read.</>,
  };
  return (
    <div>
      <Title>Caching reuses the <em>identical beginning</em> of a prompt.</Title>
      <Pick
        label="Scenario:"
        value={v}
        onChange={setV}
        options={[
          ["ideal", "Only the question changes"],
          ["timestamp", "A timestamp in system changes"],
          ["late", "Breakpoint after the question"],
        ]}
      />
      <div className="api-cache-stage">
      <PromptBar label="Request 1" segs={bar(first, null)} breaks={[late ? 3 : 2]} end={<>input cost <b>{pct(first)}%</b> of uncached</>} />
      <PromptBar label="Request 2" segs={bar(second, v === "timestamp" ? 1 : 3)} breaks={[late ? 3 : 2]} end={<>input cost <b>{pct(second)}%</b> of uncached</>} />
      </div>
      <Say tone={v === "ideal" ? "good" : "bad"}>{say[v]}</Say>
    </div>
  );
}

// ── Day 11 · where to put breakpoints ──────────────────
type BpCase = "single" | "layered" | "rolling";
export function CacheBreakpoints() {
  const [v, setV] = useState<BpCase>("single");
  const body: Record<BpCase, { bars: ReactNode; what: string; when: string }> = {
    single: {
      bars: (
        <PromptBar
          segs={[
            { name: "tools", note: "same for everyone" },
            { name: "system prompt", note: "same for everyone" },
            { name: "few-shot examples", note: "same for everyone" },
            { name: "question", note: "new every request · not cached" },
          ]}
          breaks={[2]}
        />
      ),
      what: "One marker at the end of the shared part, before the question that varies.",
      when: "Every request starts with the same instructions.",
    },
    layered: {
      bars: (
        <PromptBar
          segs={[
            { name: "tools + system", grow: 1.2, note: "never changes · shared by every customer" },
            { name: "customer policy", grow: 1.4, note: "changes a few times a day · reused across this customer's requests" },
            { name: "question", note: "new every request · not cached" },
          ]}
          breaks={[0, 1]}
        />
      ),
      what: "One marker each time the pace of change shifts: after what never changes, then after what changes occasionally.",
      when: "The prompt has parts that change at different speeds — e.g. system prompt + per-customer document + question.",
    },
    rolling: {
      bars: (
        <>
          <PromptBar label="Turn 2" segs={[{ name: "tools + system", state: "read" }, { name: "turn 1", state: "read" }, { name: "turn 2", state: "write" }]} breaks={[2]} />
          <PromptBar label="Turn 3" segs={[{ name: "tools + system", state: "read" }, { name: "turn 1", state: "read" }, { name: "turn 2", state: "read" }, { name: "turn 3", state: "write" }]} breaks={[3]} />
        </>
      ),
      what: "The marker moves to the end of the newest turn on every request. Each request reads everything up to the previous turn and writes only what is new.",
      when: "A multi-turn conversation whose history keeps growing.",
    },
  };
  const b = body[v];
  return (
    <div>
      <Title>Where do breakpoints go? <em>Where the pace of change shifts.</em></Title>
      <div className="seg" style={{ marginBottom: 16 }}>
        {(["single", "layered", "rolling"] as BpCase[]).map((k) => (
          <button key={k} className={k === v ? "on" : ""} onClick={() => setV(k)}>
            {k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>
      <div key={v} className="fade-in api-bp-stage">
        {b.bars}
        <p className="shape-what">{b.what}</p>
        <dl className="shape-facts">
          <dt>Use when</dt>
          <dd>{b.when}</dd>
        </dl>
      </div>
    </div>
  );
}

// ── Day 5 · batches ────────────────────────────────────
export function BatchFlow() {
  return (
    <div>
      <Title>A batch: <em>send many requests now, collect the results later, pay half.</em></Title>
      <div className="api-batch">
        <div className="api-batch-col">
          <span className="api-col-head">You send, each with a custom_id</span>
          {["order-1", "order-2", "order-3"].map((id) => (
            <span key={id} className="api-turn io"><C>{id}</C></span>
          ))}
        </div>
        <i className="api-arrow">→</i>
        <div className="api-batch-mid">
          <b>Message Batches</b>
          <span>runs them in the background</span>
          <span>most finish within an hour · 24 h limit</span>
          <span><b>50% of the price</b></span>
        </div>
        <i className="api-arrow">→</i>
        <div className="api-batch-col">
          <span className="api-col-head">Results come back in any order</span>
          {[["order-3", "succeeded"], ["order-1", "succeeded"], ["order-2", "errored"]].map(([id, s]) => (
            <span key={id} className="api-turn io"><C>{id}</C> <small>{s}</small></span>
          ))}
        </div>
      </div>
      <Say>Match each result to its request by <C>custom_id</C>, never by position.</Say>
    </div>
  );
}

// ── Day 6 · error classes ──────────────────────────────
const TRANSIENT: [string, string, string][] = [
  ["429", "rate_limit_error", "Wait for retry-after, back off, smooth your traffic."],
  ["500", "api_error", "Retry with backoff."],
  ["529", "overloaded_error", "Back off. After retries, maybe an evaluated fallback model."],
  ["timeout", "connection error", "Retry — and make your own side effects idempotent."],
];
const PERMANENT: [string, string, string][] = [
  ["400", "invalid_request_error", "Malformed body, wrong parameter, wrong content block."],
  ["401", "authentication_error", "Fix the key / credentials."],
  ["403", "permission_error", "The key lacks access."],
  ["404", "not_found_error", "Typo in a model ID, retired model, unknown file."],
  ["413", "request_too_large", "The request is too large."],
];
export function ErrorClasses() {
  const col = (cls: "good" | "bad", q: string, verdict: string, rows: [string, string, string][]) => (
    <div className={`api-panel api-err ${cls}`}>
      <span className="api-err-q">{q}</span>
      <h4>{verdict}</h4>
      {rows.map(([code, type, act]) => (
        <div key={code} className="api-err-row">
          <b>{code}</b>
          <span>
            <C>{type}</C>
            <br />
            {act}
          </span>
        </div>
      ))}
    </div>
  );
  return (
    <div>
      <Title>Before you retry, ask one question: <em>would the exact same request succeed later?</em></Title>
      <div className="api-two">
        {col("good", "Yes — it was bad weather", "Transient → retry with backoff", TRANSIENT)}
        {col("bad", "No — it was a typo", "Permanent → fix it, don't retry", PERMANENT)}
      </div>
    </div>
  );
}

// ── Day 6 · retry storm ────────────────────────────────
export function RetryStorm() {
  const Dot = ({ k }: { k: number }) => <span className="api-dot">{k}</span>;
  return (
    <div>
      <Title>The SDK already retries. <em>Wrap it in your own loop and the attempts multiply.</em></Title>
      <div className="api-storm">
        <div className="api-storm-row">
          <span className="api-col-head">The SDK alone (maxRetries: 2)</span>
          <div className="api-dots">
            <Dot k={1} /><i>wait</i><Dot k={2} /><i>wait longer</i><Dot k={3} />
          </div>
          <span className="api-note"><b>3 HTTP calls</b>, spaced out, honoring retry-after</span>
        </div>
        <div className="api-storm-row bad">
          <span className="api-col-head">Your own 4-try loop around the SDK</span>
          <div className="api-dots">
            {[0, 1, 2, 3].map((g) => (
              <span key={g} className="api-dot-group">
                {[1, 2, 3].map((k) => <Dot key={k} k={g * 3 + k} />)}
              </span>
            ))}
          </div>
          <span className="api-note"><b>4 × 3 = 12 HTTP calls</b> for one user request — a retry storm that makes rate limiting worse</span>
        </div>
      </div>
    </div>
  );
}

// ── Day 6 · failures after a 200 ───────────────────────
export function StreamFailure() {
  const Ev = ({ children, cls }: { children: ReactNode; cls?: string }) => <span className={`api-ev ${cls ?? ""}`}>{children}</span>;
  const rows: { name: string; tail: ReactNode; verdict: string; ok: boolean }[] = [
    { name: "Normal stream", tail: <><Ev>message_delta</Ev><i>→</i><Ev cls="end">message_stop</Ev></>, verdict: "✓ complete", ok: true },
    { name: "Connection drops", tail: <span className="api-gone">connection lost — nothing more arrives</span>, verdict: "✗ incomplete: no message_stop", ok: false },
    { name: "Error event mid-stream", tail: <Ev cls="cut">error · overloaded_error</Ev>, verdict: "✗ incomplete: no message_stop", ok: false },
  ];
  return (
    <div>
      <Title>All three start with HTTP 200. <em>Only the one that reaches <C>message_stop</C> is complete.</em></Title>
      <div className="api-streams">
        {rows.map((r) => (
          <div key={r.name} className="api-stream-row">
            <span className="api-col-head">{r.name}</span>
            <div className="api-sse-chain">
              <Ev>HTTP 200</Ev><i>→</i><Ev>message_start</Ev><i>→</i><Ev>deltas…</Ev><i>→</i>{r.tail}
            </div>
            <span className={r.ok ? "api-good" : "api-bad"}>{r.verdict}</span>
          </div>
        ))}
      </div>
      <Say>An incomplete answer must never be shown as complete: discard the partial text and re-issue, or ask the model to continue.</Say>
    </div>
  );
}

// ── Day 6 · file → content block ───────────────────────
const ROUTES: [string, ReactNode, boolean][] = [
  ["PDF, text/plain", <>a <C>document</C> block</>, true],
  ["JPEG, PNG, GIF, WebP", <>an <C>image</C> block</>, true],
  ["datasets and other formats, for code execution", <><C>container_upload</C></>, true],
  [".docx, .xlsx", <>no block takes them — convert to PDF or text first</>, false],
];
export function FileRouting() {
  return (
    <div>
      <Title>Upload once, then <em>pick the content block that matches the file's type.</em></Title>
      <div className="api-files-top">
        <span className="api-turn code">client.files.upload({"{ file }"})</span>
        <i className="api-arrow">→</i>
        <span className="api-turn io">returns <C>id</C> (the file_id) + <C>mime_type</C></span>
      </div>
      <div className="api-table api-files">
        <div className="api-tr head">
          <span>if the file is…</span>
          <span />
          <span>reference its file_id in…</span>
        </div>
        {ROUTES.map(([kind, block, ok]) => (
          <div key={kind} className="api-tr">
            <span>{kind}</span>
            <span className="api-arrow">→</span>
            <span className={ok ? "" : "api-bad"}>{block}</span>
          </div>
        ))}
      </div>
      <Say tone="bad">Wrong pairing — say, an image inside a <C>document</C> block — is a 400. Retrying sends the same mistake again.</Say>
    </div>
  );
}

// ── Day 11 · find the cost driver ──────────────────────
const OUT_RATE = 5;
const PROFILES = {
  chatbot: { name: "Chatbot, no caching", desc: "A big, stable prompt is resent uncached on every turn.", t: [60000, 0, 0, 900] },
  churn: { name: "Cache keeps breaking", desc: "Something early in the prefix changes on each call.", t: [3000, 45000, 5000, 1200] },
  verbose: { name: "Long outputs", desc: "Long outputs, thinking included, dominate.", t: [2500, 0, 20000, 9000] },
  healthy: { name: "Well cached", desc: "Mostly cache reads — already efficient.", t: [1500, 1200, 80000, 1500] },
} as const;
type ProfileId = keyof typeof PROFILES;
const METERS: { field: string; plain: string; rate: number; lever: string }[] = [
  { field: "input_tokens", plain: "input, not cached", rate: 1, lever: "Cache the stable prefix (tools, system, documents). Nobody waiting? Batch it for another 50%." },
  { field: "cache_creation_input_tokens", plain: "written to cache", rate: 1.25, lever: "Writes keep happening: find what silently changes the prefix (a timestamp, unsorted JSON, a varying tool list) or a breakpoint placed after per-request content." },
  { field: "cache_read_input_tokens", plain: "read from cache", rate: 0.1, lever: "This is already the cheap path. Look elsewhere, or trim what is cached." },
  { field: "output_tokens", plain: "output, thinking included", rate: OUT_RATE, lever: "Lower effort where quality holds, ask for a shorter output in the prompt — and measure against your eval." },
];
export function CostBreakdown() {
  const [k, setK] = useState<ProfileId>("chatbot");
  const p = PROFILES[k];
  const rows = METERS.map((m, i) => ({ ...m, tokens: p.t[i], cost: p.t[i] * m.rate }));
  const total = rows.reduce((s, r) => s + r.cost, 0);
  const driver = rows.reduce((a, b) => (b.cost > a.cost ? b : a));
  return (
    <div>
      <Title>For each meter, <em>tokens × rate = cost.</em> The biggest result is the driver.</Title>
      <Pick label="Usage profile:" value={k} onChange={setK} options={(Object.keys(PROFILES) as ProfileId[]).map((id) => [id, PROFILES[id].name])} />
      <div className="api-table api-cost">
        <div className="api-tr head">
          <span>meter in usage</span>
          <span>tokens</span>
          <span>× rate</span>
          <span>= share of the cost</span>
        </div>
        {rows.map((r) => (
          <div key={r.field} className={`api-tr ${r === driver ? "driver" : ""}`}>
            <span>
              <C>{r.field}</C>
              <small>{r.plain}</small>
            </span>
            <span>{r.tokens.toLocaleString("en-US")}</span>
            <span>{r.rate}×</span>
            <span className="api-cost-bar">
              <i style={{ width: `${Math.max(1, (r.cost / total) * 100)}%` }} />
              <b>{Math.round((r.cost / total) * 100)}%{r === driver && " ← driver"}</b>
            </span>
          </div>
        ))}
      </div>
      <p className="api-order" style={{ margin: "6px 0 0" }}>Rates are relative to the base input price. Output at {OUT_RATE}× is an example; the real ratio depends on the model.</p>
      <Say><b>{p.name}.</b> {p.desc} Driver: <C>{driver.field}</C>. {driver.lever}</Say>
    </div>
  );
}

// ── Day 11 · which TTL ─────────────────────────────────
export function TtlChooser() {
  const zones: [string, string, string, string][] = [
    ["under 5 min", "5-minute TTL", "writes cost 1.25×; every read resets the timer", "good"],
    ["5 to 60 min", "1-hour TTL", "writes cost 2×; e.g. a user who replies after 20 minutes", "good"],
    ["over an hour", "neither helps", "the entry has expired before the next request", "bad"],
  ];
  return (
    <div>
      <Title>Pick the cache lifetime (TTL) by <em>the gap between requests.</em></Title>
      <div className="api-ttl">
        {zones.map(([gap, pick, why, tone]) => (
          <div key={gap} className={`api-ttl-zone ${tone}`}>
            <span className="api-col-head">gap {gap}</span>
            <b>→ {pick}</b>
            <span className="api-note">{why}</span>
          </div>
        ))}
      </div>
      <div className="api-ttl-axis"><span>0</span><span>5 min</span><span>60 min <i>longer →</i></span></div>
    </div>
  );
}

export const registry = {
  "request-anatomy": { C: RequestAnatomy, caption: "Model, output cap and instructions sit at the top level; the conversation is the messages array." },
  "stateless-resend": { C: StatelessResend, caption: "The conversation lives in your code: each request must carry all of it." },
  "tool-choice-matrix": { C: ToolChoiceMatrix, caption: "auto and none work everywhere; forcing a call with any or tool is model-specific." },
  "client-vs-server-tool": { C: ClientVsServerTool, caption: "A client tool costs you a second request and a tool_result; a server tool comes back already executed." },
  "stop-reasons": { C: StopReasons, caption: "Branch on stop_reason before you read the content." },
  "effort-dial": { C: EffortDial, caption: "Effort trades thoroughness for tokens and latency; the default differs by model, so set it explicitly." },
  "batch-flow": { C: BatchFlow, caption: "Batches trade waiting time for a 50% discount — right when nobody is waiting on the answer." },
  "cache-breakpoints": { C: CacheBreakpoints, caption: "Stable content goes before a breakpoint; anything unique to the request goes after the last one." },
  "retry-storm": { C: RetryStorm, caption: "Tune maxRetries instead of adding a second loop." },
  "stream-failure": { C: StreamFailure, caption: "The HTTP status is sent before the stream starts, so it cannot tell you how the stream ended." },
  "file-routing": { C: FileRouting, caption: "Route on the mime_type the upload returns, not on what the user claims." },
  "ttl-chooser": { C: TtlChooser, caption: "Under 5 minutes between requests: 5m. Up to an hour: 1h. Longer: caching does not help." },
};
