/**
 * Domain 2, 3 & 8 visuals: what each surface gives the model, where config loads from,
 * how tools are defined / executed / gated, and which extension mechanism fits.
 * Every figure states its question in a `visual-title` and teaches its point with no interaction.
 */
import { useState, type ReactNode } from "react";
import { Curve, Frame, Link, Node, n } from "./shapes";
import "./platform.css";

const T = ({ x, y, children, anchor = "middle", size = 10.5, fill = "var(--muted)", weight, mono }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; size?: number; fill?: string; weight?: number; mono?: boolean }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fill={fill} fontWeight={weight} fontFamily={mono ? "var(--font-mono)" : undefined}>
    {children}
  </text>
);

// ── Day 7 · what each surface hands the model ──────────
const SURFACES: { name: string; prompt: ReactNode; extra: ReactNode }[] = [
  { name: "Messages API", prompt: <>Only the <code>system</code> you send</>, extra: <>Nothing. Just your <code>tools</code>, <code>messages</code> and documents</> },
  { name: "claude.ai", prompt: "Written by Anthropic", extra: "Projects with uploaded files, memory, connectors" },
  { name: "Claude Code", prompt: "Its own (unpublished)", extra: <>Built-in tools, settings and permissions, and <code>CLAUDE.md</code> as context</> },
  { name: "Agent SDK", prompt: <>Minimal (tool calling only), unless you set <code>systemPrompt</code></>, extra: <><code>CLAUDE.md</code> only if <code>settingSources</code> says so</> },
];
export function SurfaceContext() {
  return (
    <div>
      <p className="visual-title">Same model, four surfaces. <em>What does each one add around your message?</em></p>
      <div className="pf-matrix pf-cols-4">
        <div className="pf-rowhead" />
        {SURFACES.map((s) => <div key={s.name} className="pf-colhead">{s.name}</div>)}
        <div className="pf-rowhead">System prompt</div>
        {SURFACES.map((s) => <div key={s.name} className="pf-cell">{s.prompt}</div>)}
        <div className="pf-rowhead">Added for you</div>
        {SURFACES.map((s) => <div key={s.name} className="pf-cell">{s.extra}</div>)}
      </div>
      <p className="pf-note">A behavior you saw on one surface exists in your app only if <b>your request</b> carries it.</p>
    </div>
  );
}

// ── Day 7 · the application boundary ───────────────────
export function AppBoundary() {
  const jobs = ["holds the API key", "authenticates the user", "validates + size-limits input", "picks model + prompt version", "stores the conversation", "filters what goes back"];
  const arrow = (x1: number, x2: number, y: number) => <line x1={x1} y1={y} x2={x2} y2={y} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />;
  return (
    <div>
      <p className="visual-title">Who talks to whom? <em>The client never calls Claude directly — your server sits in between.</em></p>
      <Frame w={640} h={222} label="The client sends user input to your server. Your server holds the key and calls the Claude API. The client never calls the API directly.">
        <path d="M60 86 C 150 2, 490 2, 584 84" fill="none" stroke="var(--bad)" strokeWidth="1.5" strokeDasharray="5 4" />
        <T x={320} y={11} size={11} fill="var(--bad)">never direct — the API key would ship inside the app</T>
        <circle cx={321} cy={23} r={9} fill="var(--surface-2)" stroke="var(--bad)" strokeWidth="1.5" />
        <T x={321} y={27.5} size={12} fill="var(--bad)" weight={700}>✕</T>

        <rect x={4} y={88} width={116} height={76} rx={8} fill="transparent" stroke="var(--line-strong)" strokeWidth="1.5" />
        <T x={62} y={110} size={13} fill="var(--ink)" weight={600}>Client</T>
        <T x={62} y={126} size={11}>browser / mobile app</T>
        <T x={62} y={141} size={11}>anyone can read</T>
        <T x={62} y={154} size={11}>its code</T>

        {arrow(123, 224, 110)}
        <T x={175} y={103} size={11}>user input</T>
        {arrow(227, 126, 142)}
        <T x={175} y={158} size={11}>only what it needs</T>

        <rect x={230} y={62} width={200} height={152} rx={3} fill="var(--surface)" stroke="var(--ink-2)" strokeWidth="1.5" strokeDasharray="4 3" />
        <T x={330} y={83} size={13} fill="var(--ink)" weight={600}>Your server</T>
        {jobs.map((j, i) => (
          <T key={j} x={248} y={105 + i * 18} anchor="start" size={11.5} fill="var(--ink-2)">· {j}</T>
        ))}

        {arrow(433, 534, 110)}
        <T x={485} y={103} size={11}>key + full context</T>
        {arrow(537, 436, 142)}
        <T x={485} y={158} size={11}>response</T>

        <rect x={540} y={90} width={96} height={70} rx={9} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
        <T x={588} y={113} size={13} fill="var(--ink)" weight={600}>Claude API</T>
        <T x={588} y={130} size={11}>stateless:</T>
        <T x={588} y={145} size={11}>keeps no history</T>
      </Frame>
    </div>
  );
}

// ── Day 7 & 8 · settings scopes ────────────────────────
const SCOPES: { name: string; where: ReactNode; who: string }[] = [
  { name: "Managed", where: <>deployed by the organization (<code>managed-settings.json</code>, MDM policy, or the admin console)</>, who: "every developer · nobody can override it" },
  { name: "Command line", where: <code>--settings</code>, who: "this run only" },
  { name: "Local project", where: <code>.claude/settings.local.json</code>, who: "you, this repo · kept out of git" },
  { name: "Shared project", where: <code>.claude/settings.json</code>, who: "the team · committed to git" },
  { name: "User", where: <code>~/.claude/settings.json</code>, who: "you, all projects · not in the repo" },
];
export function SettingsPrecedence() {
  return (
    <div>
      <p className="visual-title">The same setting is set in several places. Which one wins? <em>The highest row.</em></p>
      <div className="pf-ladder">
        <div className="pf-ladder-axis" aria-hidden="true"><span>wins</span><i /><span>loses</span></div>
        <ol>
          {SCOPES.map((s, i) => (
            <li key={s.name}>
              <span className="pf-num">{i + 1}</span>
              <div>
                <b>{s.name}</b> <span className="pf-where">{s.where}</span>
                <div className="pf-sub">{s.who}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="pf-note"><b>Exception — permission rules.</b> They merge across all five rows, and a <b>deny</b> in any row beats an <b>allow</b> in any other.</p>
    </div>
  );
}

// ── Day 8 · CLAUDE.md hierarchy ────────────────────────
const MD_FILES = [
  { id: "managed", path: "/Library/Application Support/ClaudeCode/CLAUDE.md", scope: "Managed policy — the whole organization", depth: 0 },
  { id: "user", path: "~/.claude/CLAUDE.md", scope: "User — you, in every project", depth: 0 },
  { id: "root", path: "repo/CLAUDE.md", scope: "Project — the team, via git", depth: 0 },
  { id: "local", path: "repo/CLAUDE.local.md", scope: "Local — you, this repo, kept out of git", depth: 0 },
  { id: "api", path: "repo/packages/api/CLAUDE.md", scope: "Subdirectory", depth: 1 },
  { id: "web", path: "repo/packages/web/CLAUDE.md", scope: "Subdirectory", depth: 1 },
] as const;
export function ClaudeMdHierarchy() {
  const [launch, setLaunch] = useState<"root" | "api">("root");
  const [touched, setTouched] = useState(false);
  const atLaunch: string[] = ["managed", "user", "root", "local"];
  if (launch === "api") atLaunch.push("api");
  return (
    <div>
      <p className="visual-title">Six CLAUDE.md files exist. Which ones does Claude read? <em>Every one that applies — added together, broad to specific.</em></p>
      <div className="controls">
        <span className="small muted">Launch Claude in</span>
        <div className="seg">
          <button className={launch === "root" ? "on" : ""} onClick={() => setLaunch("root")}>repo/</button>
          <button className={launch === "api" ? "on" : ""} onClick={() => setLaunch("api")}>repo/packages/api/</button>
        </div>
        <button className={`toggle ${touched ? "on" : ""}`} aria-pressed={touched} onClick={() => setTouched(!touched)}>then it edits a file in packages/web/</button>
      </div>
      <div className="pf-md">
        {MD_FILES.map((f) => {
          const order = atLaunch.indexOf(f.id);
          const later = order < 0 && f.id === "web" && touched;
          const on = order >= 0 || later;
          return (
            <div key={f.id} className={`pf-md-row ${on ? "on" : "off"}`} style={{ marginLeft: f.depth * 22 }}>
              <span className="pf-num">{order >= 0 ? order + 1 : later ? "+" : "–"}</span>
              <div>
                <code>{f.path}</code> <span className="pf-sub">· {f.scope}</span>
              </div>
              <span className="pf-md-status">
                {order >= 0 ? `read at launch, ${["1st", "2nd", "3rd", "4th", "5th"][order]}` : later ? "read on demand, just now" : "waits — loads on demand"}
              </span>
            </div>
          );
        })}
      </div>
      <p className="pf-note pf-fixed">
        {launch === "root"
          ? "Launched in repo/: the four files at or above it load. Both package files sit below, so they wait."
          : "Launched in repo/packages/api/: that folder's file loads too — last, because it is the closest."}
        {touched && " Once Claude works in packages/web/, its file is added on demand."}
        {" "}Nothing overrides anything: the files add up. It is <b>guidance</b>, not enforcement.
      </p>
    </div>
  );
}

// ── Day 8 · extension chooser ──────────────────────────
const EXTS: { name: string; when: string; need: string }[] = [
  { name: "CLAUDE.md", when: "Always in context, every session", need: "Every session should know `pnpm test` and our naming conventions" },
  { name: "Rules file", when: "Path-scoped: loads only for matching files", need: "PCI rules that only matter under services/payments/" },
  { name: "Skill", when: "Loads when Claude judges it relevant", need: "Know how to build our dashboards, chart script included" },
  { name: "User-invoked skill", when: "Loads only when a human types /name", need: "A 12-step release checklist, only when someone asks (/release)" },
  { name: "Subagent", when: "Works in its own context, returns a summary", need: "Read 60 CI logs and report the 3 root causes" },
  { name: "Hook", when: "Fires on a lifecycle event, whatever Claude decides", need: "Never let Claude edit .env, even if asked" },
  { name: "MCP server", when: "Connects Claude to an external system", need: "Query our ticketing system from Claude Code" },
  { name: "Plugin", when: "Packages all of the above for distribution", need: "30 repos need the same skills, hooks and MCP config" },
];
export function ExtensionChooser() {
  return (
    <div>
      <p className="visual-title">Eight ways to extend Claude Code. <em>Pick by when it loads and who triggers it.</em></p>
      <div className="pf-table pf-ext">
        <div className="pf-th">Mechanism</div>
        <div className="pf-th">When it acts</div>
        <div className="pf-th">A need it fits</div>
        {EXTS.map((e) => (
          <div className="pf-tr" key={e.name}>
            <div><b>{e.name}</b></div>
            <div>{e.when}</div>
            <div className="pf-quote">“{e.need.replace(/`/g, "")}”</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Day 16 · the tool definition is all the model sees ─
export function ToolContract() {
  return (
    <div>
      <p className="visual-title">What does Claude know about your tool? <em>Only its definition — never your code.</em></p>
      <div className="pf-grid pf-contract">
        <div className="pf-card">
          <div className="pf-tag">The model reads this — the tool definition</div>
          <dl className="pf-def">
            <dt><code>name</code></dt>
            <dd><code>get_order</code></dd>
            <dt><code>description</code></dt>
            <dd>
              <span className="pf-part">Returns the status and delivery date of one order.<i>what it does and returns</i></span>
              <span className="pf-part">Use when the customer asks about an existing order.<i>when to use it</i></span>
              <span className="pf-part">If you don't have the order ID, ask the customer. Don't guess.<i>what to do when information is missing</i></span>
            </dd>
            <dt><code>input_schema</code></dt>
            <dd>
              <span className="pf-part"><code>order_id</code> (string, required): “Order ID, like ORD-482913. Not a customer name.”<i>format, an example, and what it is not</i></span>
            </dd>
          </dl>
        </div>
        <div className="pf-card pf-dashed">
          <div className="pf-tag">The model never sees this — your handler</div>
          <pre className="pf-code">{`function getOrder(id) {\n  // query the DB…\n}`}</pre>
          <p className="pf-sub">Your code runs the call. Nothing in here can guide the model's choice.</p>
        </div>
      </div>
    </div>
  );
}

// ── Day 16 · shape the result ──────────────────────────
export function ResultShaping() {
  return (
    <div>
      <p className="visual-title">The same order lookup, returned two ways. <em>The result stays in context for the rest of the loop.</em></p>
      <div className="pf-grid pf-2">
        <div className="pf-card">
          <div className="pf-tag pf-bad">✕ Raw API dump</div>
          <pre className="pf-code">{`{ "id": "ORD-482913",\n  "st": 3,\n  "cust": { "email": "…" },\n  "pay": { "card_last4": "…" },\n  "internal_notes": "…",\n  "audit": [ … ],\n  … dozens more fields }`}</pre>
          <ul className="pf-list">
            <li>costs tokens on every later turn</li>
            <li>buries the signal</li>
            <li>exposes fields the model may repeat</li>
          </ul>
        </div>
        <div className="pf-card">
          <div className="pf-tag pf-good">✓ Shaped by the handler</div>
          <pre className="pf-code">{`{ "order_id": "ORD-482913",\n  "status": "shipped",\n  "delivery_date": "2026-12-04" }`}</pre>
          <ul className="pf-list">
            <li>only the fields the task needs</li>
            <li>flattened</li>
            <li>internal code <code>3</code> turned into the word “shipped”</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// ── Day 16 · three kinds of tool error ─────────────────
const ERRS: { kind: string; msg: string; next: string }[] = [
  { kind: "Invalid input", msg: "“Maria Lopez is not an order ID. IDs look like ORD-482913.”", next: "fix the argument" },
  { kind: "Not found", msg: "“No order with ID ORD-482913.”", next: "ask the user, or stop" },
  { kind: "Transient upstream failure", msg: "“The order service is not responding right now.”", next: "retry later" },
];
export function ToolErrors() {
  return (
    <div>
      <p className="visual-title">Three failures that need three different recoveries. <em>The error message is how the model tells them apart.</em></p>
      <div className="pf-table pf-errs">
        <div className="pf-th">What went wrong</div>
        <div className="pf-th">The tool_result says (is_error: true)</div>
        <div className="pf-th">So the model can</div>
        {ERRS.map((e) => (
          <div className="pf-tr" key={e.kind}>
            <div><b>{e.kind}</b></div>
            <div className="pf-quote">{e.msg}</div>
            <div>→ {e.next}</div>
          </div>
        ))}
      </div>
      <p className="pf-note">An empty or cheerful result hides all three — and the model reports work that never happened.</p>
    </div>
  );
}

// ── Day 16 · who executes the tool ─────────────────────
export function WhoExecutes() {
  const c1 = n(110, 78, 110, 40), h1 = n(440, 78, 190, 42);
  const c2 = n(70, 196, 96, 40), s2 = n(215, 196, 130, 42), y2 = n(440, 196, 190, 42);
  return (
    <div>
      <p className="visual-title">Who runs the tool? <em>Look at which side of the line the tool sits on.</em></p>
      <Frame w={560} h={244} label="A client tool is executed by your code on your side. A server tool is executed by Anthropic; your code only declares it and receives the results in the response.">
        <line x1={300} y1={4} x2={300} y2={222} stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="2 5" />
        <T x={150} y={14} size={11} weight={600} fill="var(--ink-2)">ANTHROPIC'S SIDE</T>
        <T x={430} y={14} size={11} weight={600} fill="var(--ink-2)">YOUR SIDE</T>

        <T x={6} y={40} anchor="start" size={12} fill="var(--ink)" weight={600}>Client tool — your code runs it</T>
        <Node at={c1} kind="llm" label="Claude" />
        <Node at={h1} kind="code" label="your handler" sub="runs in your systems" />
        <Curve d="M168 70 C 230 52, 290 52, 340 68" label="1 · tool_use" lx={236} ly={50} />
        <Curve d="M342 88 C 290 106, 230 106, 170 90" label="2 · tool_result" lx={236} ly={118} />

        <line x1={6} y1={138} x2={554} y2={138} stroke="var(--line)" strokeWidth="1" />

        <T x={6} y={160} anchor="start" size={12} fill="var(--ink)" weight={600}>Server tool — Anthropic runs it</T>
        <Node at={c2} kind="llm" label="Claude" />
        <Node at={s2} kind="code" label="web_search" sub="run by Anthropic" />
        <line x1={121} y1={196} x2={146} y2={196} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" markerStart="url(#shape-arrow)" />
        <Node at={y2} kind="code" label="your code" sub="only declares the tool" />
        <line x1={283} y1={196} x2={340} y2={196} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
        <T x={312} y={236}>the response already contains the results</T>
      </Frame>
    </div>
  );
}

// ── Day 16 · the approval gate ─────────────────────────
export function ApprovalGate() {
  const m = n(55, 76, 90, 40), g = n(205, 76, 100, 40), h = n(360, 76, 100, 40), x = n(530, 76, 120, 40);
  return (
    <div>
      <p className="visual-title">Where does a confirmation step live? <em>In your code, between Claude's request and the action.</em></p>
      <Frame w={600} h={160} label="Claude requests a tool call. A gate in your code checks it. Sensitive calls go to a person: approved calls execute, declined calls return a user-declined result to Claude. Read-only calls pass straight through.">
        <Curve d="M205 53 C 260 14, 470 14, 526 51" label="read-only call → passes straight through" lx={366} ly={14} />
        <Node at={m} kind="llm" label="Claude" sub="wants a refund" />
        <Link a={m} b={g} label="tool_use" />
        <Node at={g} kind="code" label="gate" sub="code inspects it" />
        <Link a={g} b={h} label="sensitive" />
        <Node at={h} kind="io" label="A person" sub="approve?" />
        <Link a={h} b={x} label="yes" />
        <Node at={x} kind="code" label="execute" sub="issue_refund(…)" />
        <Curve d="M360 99 C 340 146, 90 146, 57 101" label="no → a “user declined” result goes back to Claude" lx={208} ly={150} />
      </Frame>
      <p className="pf-note">A prompt that says “confirm first” is a request. This gate is code — it runs every time.</p>
    </div>
  );
}

// ── Day 16 · MCP primitives ────────────────────────────
const PRIMS: { name: string; who: string; label: string; ex: ReactNode }[] = [
  { name: "Tools", who: "Claude decides", label: "model-controlled", ex: <><code>create_ticket(title, priority)</code> — an action Claude chooses to call.</> },
  { name: "Resources", who: "The app decides", label: "application-controlled", ex: <><code>spec://payments/v2</code> — data the client app attaches as context.</> },
  { name: "Prompts", who: "The user decides", label: "user-controlled", ex: <><code>/incident-review</code> — a template a person explicitly picks.</> },
];
export function McpPrimitives() {
  return (
    <div>
      <p className="visual-title">An MCP server offers three kinds of things. <em>They differ by who decides to use them.</em></p>
      <div className="pf-server">
        <div className="pf-tag">One MCP server</div>
        <div className="pf-grid pf-3">
          {PRIMS.map((p) => (
            <div className="pf-card" key={p.name}>
              <h4>{p.name}</h4>
              <div className="pf-who">{p.who}</div>
              <div className="pf-sub">{p.label}</div>
              <p style={{ marginTop: 8 }}>{p.ex}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Day 16 · MCP transports ────────────────────────────
export function McpTransports() {
  const a = n(62, 62, 96, 38), b = n(210, 62, 104, 38);
  const srv = n(214, 62, 100, 40);
  return (
    <div>
      <p className="visual-title">Two ways a client reaches an MCP server. <em>Same machine, or over the network?</em></p>
      <div className="pf-grid pf-2">
        <div className="pf-card">
          <h4>stdio — local</h4>
          <Frame w={280} h={112} label="stdio: client and server run on one machine; the client launches the server as a subprocess and they talk over stdin and stdout">
            <rect x={4} y={18} width={272} height={90} rx={10} fill="none" stroke="var(--line-strong)" strokeWidth="1.2" strokeDasharray="2 4" />
            <T x={140} y={13}>one machine</T>
            <Node at={a} kind="code" label="MCP client" />
            <Node at={b} kind="code" label="MCP server" />
            <line x1={114} y1={62} x2={153} y2={62} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" markerStart="url(#shape-arrow)" />
            <T x={134} y={98}>stdin / stdout — the client launches the server</T>
          </Frame>
          <ul className="pf-list">
            <li>single user, no network surface</li>
            <li>credentials come from the environment</li>
          </ul>
        </div>
        <div className="pf-card">
          <h4>Streamable HTTP — remote</h4>
          <Frame w={280} h={112} label="Streamable HTTP: many clients reach one independent server over HTTP, each presenting an OAuth token">
            {[24, 62, 100].map((y) => (
              <g key={y}>
                <rect x={6} y={y - 12} width={74} height={24} rx={3} fill="var(--surface)" stroke="var(--ink-2)" strokeWidth="1.3" strokeDasharray="4 3" />
                <T x={43} y={y + 4} size={11} fill="var(--ink)" mono>client</T>
                <line x1={83} y1={y} x2={158} y2={62 + (y - 62) * 0.25} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
              </g>
            ))}
            <Node at={srv} kind="code" label="MCP server" />
            <T x={276} y={22} anchor="end">HTTP POST + OAuth token</T>
            <T x={276} y={102} anchor="end">answers: JSON or SSE stream</T>
          </Frame>
          <ul className="pf-list">
            <li>shared, multi-user, production</li>
            <li>the server validates each token was issued for it</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// ── Day 17 · four mechanisms ───────────────────────────
const MECHS: { name: string; what: ReactNode; ex: string; gives: string }[] = [
  { name: "Built-in tool", what: "Ready-made and kept current by Anthropic. Server tools you only switch on; client ones (bash, memory) your code still runs.", ex: "Current web results for a research answer → web_search", gives: "access" },
  { name: "Custom tool", what: "Your own function. You write its name, description and schema, and your app runs it.", ex: "Look up an order in your own app's database", gives: "access" },
  { name: "Skill", what: <>A folder of instructions (<code>SKILL.md</code>) plus optional files and scripts, loaded only when the task calls for it.</>, ex: "Our report style guide + a chart-making script", gives: "know-how" },
  { name: "MCP server", what: "A separate server that speaks a standard protocol. Built once, usable by every MCP client.", ex: "A ticket system used by 3 apps and Claude Code", gives: "access, shared" },
];
export function CapabilityMap() {
  return (
    <div>
      <p className="visual-title">Four ways to give Claude a capability. <em>Three give access to something; one gives know-how.</em></p>
      <div className="pf-grid pf-2">
        {MECHS.map((m) => (
          <div className={`pf-card ${m.gives === "know-how" ? "pf-accent" : ""}`} key={m.name}>
            <div className="pf-cardhead">
              <h4>{m.name}</h4>
              <span className="chip">gives {m.gives}</span>
            </div>
            <p>{m.what}</p>
            <p className="pf-sub" style={{ marginTop: 6 }}>Fits: {m.ex}</p>
          </div>
        ))}
      </div>
      <p className="pf-note">They combine: an MCP server gives access, a Skill teaches Claude how to use it well.</p>
    </div>
  );
}

// ── Day 17 · three questions × four mechanisms ─────────
const QUESTIONS: { q: string; a: ReactNode[] }[] = [
  { q: "Where does it run?", a: ["Anthropic's servers (server tools), or your harness (client built-ins)", "Your application process, next to your data", "Files on disk or in a container, read and run by Claude's environment", "A separate server: local (stdio) or remote (HTTP)"] },
  { q: "Who maintains it?", a: ["Anthropic", "Your app team", "Whoever owns the know-how", "The team that owns the external system"] },
  { q: "How does Claude find it?", a: ["Declared by type; the model already knows it", "Name, description and schema, sent in every request", "Description listed; body loaded when the task matches", "Listed by the server when the client connects"] },
];
export function CapabilityQuestions() {
  const cols = ["Built-in tool", "Custom tool", "Skill", "MCP server"];
  return (
    <div>
      <p className="visual-title">Three questions pick the mechanism. <em>Find the column whose answers match your situation.</em></p>
      <div className="pf-matrix pf-cols-4">
        <div className="pf-rowhead" />
        {cols.map((c) => <div key={c} className="pf-colhead">{c}</div>)}
        {QUESTIONS.map((row) => [
          <div key={row.q} className="pf-rowhead">{row.q}</div>,
          ...row.a.map((a, i) => <div key={row.q + i} className="pf-cell">{a}</div>),
        ])}
      </div>
    </div>
  );
}

// ── Day 17 · access gap vs know-how gap ────────────────
export function GapKinds() {
  const c = n(52, 40, 84, 38), w = n(222, 40, 104, 38);
  return (
    <div>
      <p className="visual-title">Name the gap before you pick a fix. <em>Can Claude not reach the system — or reach it and use it badly?</em></p>
      <div className="pf-grid pf-2">
        <div className="pf-card">
          <h4>Access gap</h4>
          <Frame w={280} h={84} label="Access gap: Claude has no connection to the warehouse">
            <Node at={c} kind="llm" label="Claude" />
            <Node at={w} kind="code" label="warehouse" />
            <line x1={97} y1={40} x2={164} y2={40} stroke="var(--bad)" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx={131} cy={40} r={9} fill="var(--surface)" stroke="var(--bad)" strokeWidth="1.5" />
            <T x={131} y={44.5} size={12} fill="var(--bad)" weight={700}>✕</T>
            <T x={140} y={78}>no connection — Claude can't query it</T>
          </Frame>
          <p><b>Fix: a tool</b> — built-in, custom, or an MCP server.</p>
        </div>
        <div className="pf-card">
          <h4>Know-how gap</h4>
          <Frame w={280} h={84} label="Know-how gap: Claude can reach the warehouse but queries the wrong tables">
            <Node at={c} kind="llm" label="Claude" />
            <Node at={w} kind="code" label="warehouse" />
            <Link a={c} b={w} />
            <T x={140} y={78}>connected — but wrong tables, steps out of order</T>
          </Frame>
          <p><b>Fix: a Skill</b> — or CLAUDE.md, if every session needs it.</p>
        </div>
      </div>
      <p className="pf-note">Instructions can't fix an access gap, and a new connection can't fix a know-how gap.</p>
    </div>
  );
}

// ── Day 17 · custom tool vs MCP server ─────────────────
export function ToolVsMcp() {
  const tool = n(80, 62, 96, 36), sys = n(225, 62, 96, 36);
  const srv = n(148, 62, 94, 40), sys2 = n(245, 62, 62, 36);
  return (
    <div>
      <p className="visual-title">The same function, built two ways. <em>How many clients need it?</em></p>
      <div className="pf-grid pf-2">
        <div className="pf-card">
          <h4>Custom tool — one app</h4>
          <Frame w={280} h={116} label="Custom tool: the tool is defined inside one application, which calls the ticket system directly">
            <rect x={6} y={22} width={150} height={84} rx={10} fill="none" stroke="var(--line-strong)" strokeWidth="1.2" strokeDasharray="2 4" />
            <T x={81} y={16}>your app</T>
            <Node at={tool} kind="code" label="tool" sub="defined here" />
            <Link a={tool} b={sys} />
            <Node at={sys} kind="io" label="ticket system" />
          </Frame>
          <ul className="pf-list">
            <li>no extra process, no protocol</li>
            <li>a second app means a copied definition — and copies drift</li>
          </ul>
        </div>
        <div className="pf-card">
          <h4>MCP server — every client</h4>
          <Frame w={280} h={116} label="MCP server: Claude Code, Claude Desktop and your agents all connect to one MCP server, which talks to the ticket system">
            {[["Claude Code", 24], ["Desktop", 62], ["your agents", 100]].map(([l, y]) => (
              <g key={l as string}>
                <rect x={4} y={(y as number) - 12} width={78} height={24} rx={3} fill="var(--surface)" stroke="var(--ink-2)" strokeWidth="1.3" strokeDasharray="4 3" />
                <T x={43} y={(y as number) + 4} size={10.5} fill="var(--ink)">{l}</T>
                <line x1={85} y1={y as number} x2={95} y2={62 + ((y as number) - 62) * 0.3} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
              </g>
            ))}
            <Node at={srv} kind="code" label="MCP server" sub="one owner" />
            <line x1={197} y1={62} x2={208} y2={62} stroke="var(--ink-2)" strokeWidth="1.5" markerEnd="url(#shape-arrow)" />
            <Node at={sys2} kind="io" label="tickets" />
          </Frame>
          <ul className="pf-list">
            <li>setup cost: a process or endpoint, a transport, auth</li>
            <li>buys reuse and one clear owner</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export const registry = {
  "surface-context": { C: SurfaceContext, caption: "The API adds nothing: whatever another surface supplied, your request must now carry." },
  "app-boundary": { C: AppBoundary, caption: "The key, the prompt, the policy and the history all live on your server — never in the client." },
  "settings-precedence": { C: SettingsPrecedence, caption: "For a single setting the highest scope wins; for permission rules a deny anywhere wins." },
  "tool-contract": { C: ToolContract, caption: "The definition is the only thing that steers the model's tool choice, so that is where misuse gets fixed." },
  "result-shaping": { C: ResultShaping, caption: "Return the smallest result the model can act on." },
  "tool-errors": { C: ToolErrors, caption: "Say what went wrong and what to do next, so the model picks the right recovery." },
  "who-executes": { C: WhoExecutes, caption: "Client tools run in your code; server tools run on Anthropic's side and arrive already resolved." },
  "approval-gate": { C: ApprovalGate, caption: "Irreversible actions pass through a gate that code enforces, not one a prompt asks for." },
  "mcp-transports": { C: McpTransports, caption: "stdio for one developer's local server; Streamable HTTP with OAuth for a shared remote one." },
  "capability-questions": { C: CapabilityQuestions, caption: "Where it runs, who maintains it and how Claude finds it — together they pick the mechanism." },
  "gap-kinds": { C: GapKinds, caption: "A tool lets Claude reach; a Skill teaches Claude how." },
  "tool-vs-mcp": { C: ToolVsMcp, caption: "Keep it a custom tool until a second client really needs it." },
};
