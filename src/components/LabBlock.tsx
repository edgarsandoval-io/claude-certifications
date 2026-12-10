import { useEffect, useRef, useState } from "react";
import CodeMirror, { EditorView } from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import type { Lab } from "../content/types";
import { labSource } from "../content";
import { Prose } from "./Prose";
import { TermScope } from "./terms";
import { dayState, recordPrediction, useProgress } from "../engine/store";
import { useResolvedTheme } from "../engine/theme";

type Line = { kind: "out" | "err" | "sys"; text: string };

/**
 * Your edits survive a reload or a change of page. They are kept per lab, next to the source they
 * were made on: if the lab file itself changes, the saved edit is dropped so you never run stale code.
 */
const draftKey = (labId: string) => `koan-lab-draft:${labId}`;
function loadDraft(labId: string): string {
  const source = labSource(labId);
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(labId)) ?? "null") as { source: string; code: string } | null;
    if (saved && saved.source === source) return saved.code;
  } catch {
    /* unreadable draft: fall back to the original */
  }
  return source;
}
function saveDraft(labId: string, code: string) {
  const source = labSource(labId);
  try {
    if (code === source) localStorage.removeItem(draftKey(labId));
    else localStorage.setItem(draftKey(labId), JSON.stringify({ source, code }));
  } catch {
    /* storage full or blocked: the edit still lives in memory */
  }
}

/**
 * Predict → run → compare. You commit to a prediction first (that's what turns a demo into a
 * test of your mental model), then run real code against the API and see if reality agrees.
 * The code is editable: the "try next" ideas are meant to be done here.
 */
export function LabBlock({ lab, day, onDone }: { lab: Lab; day: number; onDone: () => void }) {
  const p = useProgress();
  const prediction = dayState(p, day).predictions[lab.id];
  const [code, setCodeState] = useState(() => loadDraft(lab.id));
  const setCode = (next: string) => {
    setCodeState(next);
    saveDraft(lab.id, next);
  };
  const edited = code !== labSource(lab.id);
  const [lines, setLines] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const [ran, setRan] = useState(false);
  const [keyConfigured, setKeyConfigured] = useState<boolean | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const runCardRef = useRef<HTMLDivElement>(null);
  const theme = useResolvedTheme();

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((h) => setKeyConfigured(h.keyConfigured))
      .catch(() => setKeyConfigured(false));
  }, []);

  // When the notes appear the editor gets shorter; bring the card back to the top of the window.
  useEffect(() => {
    if (ran) runCardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [ran]);

  useEffect(() => {
    consoleRef.current?.scrollTo({ top: consoleRef.current.scrollHeight });
  }, [lines]);

  async function run() {
    setLines([{ kind: "sys", text: `$ npx tsx labs/${lab.id}.ts${edited ? "   (your edited version)" : ""}\n` }]);
    setRunning(true);
    runCardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json", "x-koan": "1" },
        body: JSON.stringify({ labId: lab.id, code }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const event = /^event: (.*)$/m.exec(chunk)?.[1];
          const data = /^data: (.*)$/m.exec(chunk)?.[1];
          if (!event || !data) continue;
          const payload = JSON.parse(data);
          if (event === "out") setLines((l) => [...l, { kind: "out", text: payload.text }]);
          if (event === "err") setLines((l) => [...l, { kind: "err", text: payload.text }]);
          if (event === "exit")
            setLines((l) => [...l, { kind: "sys", text: `\n— exited ${payload.code ?? payload.signal} in ${(payload.ms / 1000).toFixed(1)}s${payload.timedOut ? " (timed out)" : ""}\n` }]);
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setLines((l) => [...l, { kind: "err", text: `\n${(e as Error).message}\n` }]);
    } finally {
      setRunning(false);
      setRan(true);
    }
  }

  return (
    <div className="stack lab-stack">
      <div className="card">
        <span className="eyebrow">Lab · {lab.objective}</span>
        <h2 style={{ margin: "6px 0 14px" }}>{lab.title}</h2>
        <TermScope.Provider value={true}><Prose paragraphs={lab.brief} /></TermScope.Provider>
        <div className="row small muted">
          <span className="chip">{lab.usesApi ? "Calls the Claude API" : "Runs locally"}</span>
          {lab.usesApi && <span className="chip">{lab.estCost} per run</span>}
        </div>
      </div>

      <div className="card">
        <span className="eyebrow">1 · Predict first</span>
        <p style={{ margin: "8px 0 14px", fontSize: "1.05rem" }}>{lab.predict.question}</p>
        <div className="options">
          {lab.predict.options.map((o, i) => (
            <button
              key={i}
              className={`option ${prediction === i ? (ran ? (i === lab.predict.answer ? "correct" : "wrong") : "selected") : ran && i === lab.predict.answer ? "correct" : ""}`}
              disabled={prediction !== undefined}
              onClick={() => recordPrediction(day, lab.id, i)}
            >
              <span className="letter">{i + 1}</span>
              <span>{o}</span>
            </button>
          ))}
        </div>
        {ran && prediction !== undefined && (
          <p className="fade-in" style={{ marginTop: 14 }}>
            <strong>{prediction === lab.predict.answer ? "Your model of the system was right. " : "Reality disagreed with your prediction — that gap is the lesson. "}</strong>
            {lab.predict.explain}
          </p>
        )}
      </div>

      <div className="card wide" ref={runCardRef}>
        <div className="spread" style={{ marginBottom: 12 }}>
          <span className="eyebrow">2 · Run it · labs/{lab.id}.ts{edited && <span className="chip edited-chip">edited · Run uses your version</span>}</span>
          <div className="row">
            <button className="btn ghost sm" disabled={!edited} onClick={() => setCode(labSource(lab.id))}>
              Reset code
            </button>
            {running ? (
              <button className="btn sm" onClick={() => abortRef.current?.abort()}>
                Stop
              </button>
            ) : (
              <button className="btn accent sm" onClick={run} disabled={prediction === undefined} title={prediction === undefined ? "Predict first" : undefined}>
                ▶ Run
              </button>
            )}
          </div>
        </div>
        {keyConfigured === false && lab.usesApi && (
          <div className="notice warn" style={{ marginBottom: 12 }}>
            No API key configured yet. Copy <code>koan/.env.example</code> to <code>koan/.env</code> and paste your key — no restart needed. Until then you can still
            read the code, or <button className="btn ghost sm" onClick={() => setRan(true)}>reveal the answer without running</button>.
          </div>
        )}
        {/* Code and output on the left (two thirds); what to look for and what to try on the right. */}
        <div className="lab-split">
          <div className="lab-main">
            <div className={lines.length > 0 ? "editor compact" : "editor"}>
              <CodeMirror value={code} onChange={setCode} editable={prediction !== undefined} readOnly={prediction === undefined} extensions={[javascript({ typescript: true }), EditorView.lineWrapping]} theme={theme} basicSetup={{ foldGutter: false }} />
            </div>
            {lines.length > 0 && (
              <div className="console" ref={consoleRef}>
                {lines.map((l, i) => (
                  <span key={i} className={l.kind === "out" ? "" : l.kind}>
                    {l.text}
                  </span>
                ))}
              </div>
            )}
          </div>
          <aside className="lab-notes">
            {ran ? (
              <div className="fade-in">
                <span className="eyebrow">3 · Observe</span>
                <Prose paragraphs={lab.observe} />
                <span className="eyebrow">Try next</span>
                <ul className="prose">
                  {lab.tryNext.map((t, i) => (
                    <li key={i}><Prose paragraphs={[t]} /></li>
                  ))}
                </ul>
                <div className="row" style={{ justifyContent: "flex-end" }}>
                  <button className="btn primary sm" onClick={onDone}>
                    Lab done →
                  </button>
                </div>
              </div>
            ) : (
              <p className="muted small" style={{ margin: 0 }}>{prediction === undefined ? "Read the code first: the prediction is answered from what it sets up. Pick an option above, then Run (editing unlocks too)." : "Run the code. What to observe and what to try next will appear here, beside the code and its output."}</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
