import { useEffect, useMemo, useState } from "react";
import { PLAN } from "../content/plan";
import { examsForDay, type ExamSpec } from "../content/exams";
import { DOMAINS, domainById, domainOf } from "../content/blueprint";
import { DISTRACTORS, principleById } from "../content/principles";
import { Inline, Rich } from "../components/Prose";
import { update, useProgress } from "../engine/store";
import { recordAttempt } from "../engine/learning";
import { navigate } from "../router";
import { ScenarioBox } from "../components/ScenarioBox";
import { isArch } from "../content/track";
import { decode, encode, isCorrect, isKeyed, selectCount, selectLabel } from "../content/answers";

/**
 * Exam conditions: a countdown, no feedback until you submit, free navigation, flags.
 * Afterwards: a domain-by-domain breakdown (like the real score report) and a review of every
 * question. Misses from checkpoints become Recall re-tests.
 */
export function ExamDay({ day }: { day: number }) {
  const p = useProgress();
  const plan = PLAN[day - 1];
  const forms = examsForDay(day);
  const [active, setActive] = useState<ExamSpec | null>(null);
  if (active) return <ExamRunner spec={active} onExit={() => setActive(null)} />;
  return (
    <div className="focus-col stack">
      <div style={{ textAlign: "center" }}>
        <span className="eyebrow">Day {day}</span>
        <h1 style={{ margin: "8px 0" }}>{plan.title}</h1>
        <p className="muted">{plan.focus}</p>
        <button className="btn ghost sm" onClick={() => navigate("/recall")}>Do today's recall first (due cards & re-tests)</button>
      </div>
      {plan.kind === "rest" ? (
        <div className="card" style={{ textAlign: "center" }}>
          <p>No new material today. Clear what is due, skim the questions you missed, and stop early.</p>
          <button className="btn primary" onClick={() => navigate("/recall")}>Open today's recall →</button>
        </div>
      ) : forms.length === 0 ? (
        <div className="card" style={{ textAlign: "center" }}>
          <p>This day's question bank is still being written. It will appear here automatically.</p>
          {plan.kind === "checkpoint" && (
            <button className="btn" onClick={() => navigate(`/day/${day}`)}>
              Go to today's study session
            </button>
          )}
        </div>
      ) : (
        forms.map((f) => {
          const result = p.exams.find((e) => e.id === f.id);
          return (
            <div key={f.id} className="card spread">
              <div>
                <h3>{f.title}</h3>
                <span className="muted small">
                  {f.questions.length} questions · {f.minutes} minutes · no pausing
                </span>
              </div>
              <div className="row">
                {result && (
                  <span className="chip">
                    last: {Math.round((result.correct / result.total) * 100)}%
                  </span>
                )}
                <button className="btn primary" onClick={() => setActive(f)}>
                  {result ? "Retake" : "Start"} →
                </button>
              </div>
            </div>
          );
        })
      )}
      <p className="muted small" style={{ textAlign: "center" }}>
        {isArch
          ? "Same shape as the real exam: 60 items in 120 minutes, built from 4 scenarios drawn from a bank of 6. Each scenario ends with a case: a longer situation with four questions. Some items ask for two answers. Scaled pass score 720/1000. Aim to clear ~85% here to leave margin."
          : "Same shape as the real exam: 70 items in 120 minutes (60 scored + 10 unscored, not identified), some asking for two answers, scaled pass score 720/1000. Aim to clear ~80% here to leave margin."}
      </p>
    </div>
  );
}

function ExamRunner({ spec, onExit }: { spec: ExamSpec; onExit: () => void }) {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(Date.now());
  const [submitted, setSubmitted] = useState(false);
  const total = spec.minutes * 60;
  const left = Math.max(0, total - Math.floor((now - started) / 1000));

  useEffect(() => {
    if (submitted) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [submitted]);
  useEffect(() => {
    if (left === 0 && !submitted) submit();
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit() {
    setSubmitted(true);
    const byDomain: Record<number, { total: number; correct: number }> = {};
    let correct = 0;
    for (const q of spec.questions) {
      const d = domainOf(q.objective);
      byDomain[d] ??= { total: 0, correct: 0 };
      byDomain[d].total++;
      const ok = isCorrect(q, answers[q.id]);
      if (ok) {
        correct++;
        byDomain[d].correct++;
      }
      recordAttempt({ qid: q.id, objective: q.objective, correct: ok, confidence: "unsure", context: spec.context });
    }
    update((dr) => {
      dr.exams.push({ id: spec.id, at: new Date().toISOString(), total: spec.questions.length, correct, byDomain, seconds: Math.floor((Date.now() - started) / 1000), answers });
    });
  }

  /** Single-answer items replace the pick; "select two" items toggle, up to the number asked for. */
  function choose(q: ExamSpec["questions"][number], id: string) {
    setAnswers((a) => {
      const need = selectCount(q);
      if (need === 1) return { ...a, [q.id]: id };
      const cur = decode(a[q.id]);
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < need ? [...cur, id] : cur;
      const out = { ...a };
      if (next.length) out[q.id] = encode(next);
      else delete out[q.id];
      return out;
    });
  }
  const complete = (x: ExamSpec["questions"][number]) => decode(answers[x.id]).length === selectCount(x);

  if (submitted) return <ExamReview spec={spec} answers={answers} onExit={onExit} />;

  const q = spec.questions[i];
  const scenarioOrder = [...new Set(spec.questions.map((x) => x.scenario).filter((s): s is number => s !== undefined))];
  const scenarioPosition = (s: number) => (scenarioOrder.length > 1 ? `scenario ${scenarioOrder.indexOf(s) + 1} of ${scenarioOrder.length}` : undefined);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div className="focus-col stack">
      <div className="spread">
        <span className="eyebrow">{spec.title}</span>
        <span className="timer" style={{ color: left < 300 ? "var(--bad)" : undefined }}>
          {mm}:{ss}
        </span>
      </div>
      <div className="qnav">
        {spec.questions.map((x, k) => (
          <button key={x.id} className={`${complete(x) ? "answered" : answers[x.id] ? "partial" : ""} ${k === i ? "current" : ""} ${flags.has(x.id) ? "flagged" : ""}`} onClick={() => setI(k)}>
            {k + 1}
          </button>
        ))}
      </div>
      <div className="card" key={q.id}>
        <div className="spread small muted">
          <span>
            Question {i + 1} of {spec.questions.length} · {selectLabel(q).toLowerCase()}
          </span>
          <button
            className="btn ghost sm"
            onClick={() =>
              setFlags((f) => {
                const n = new Set(f);
                if (n.has(q.id)) n.delete(q.id);
                else n.add(q.id);
                return n;
              })
            }
          >
            {flags.has(q.id) ? "⚑ Flagged" : "⚐ Flag for review"}
          </button>
        </div>
        {q.scenario !== undefined && <ScenarioBox id={q.scenario} position={scenarioPosition(q.scenario)} caseId={q.case} />}
        <div className="q-stem">
          <Rich text={q.stem} />
        </div>
        {selectCount(q) > 1 && <div className="select-n">{selectLabel(q)}.</div>}
        <div className="options">
          {q.options.map((o) => (
            <button key={o.id} className={`option ${decode(answers[q.id]).includes(o.id) ? "selected" : ""}`} onClick={() => choose(q, o.id)}>
              <span className="letter">{o.id}</span>
              <span>
                <Inline text={o.text} />
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="spread">
        <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>
          ← Previous
        </button>
        <span className="muted small">
          {spec.questions.filter(complete).length} answered · {flags.size} flagged
        </span>
        {i + 1 < spec.questions.length ? (
          <button className="btn" onClick={() => setI(i + 1)}>
            Next →
          </button>
        ) : (
          <button className="btn primary" onClick={() => confirm("Submit the exam? You can't change answers afterwards.") && submit()}>
            Submit exam
          </button>
        )}
      </div>
    </div>
  );
}

function ExamReview({ spec, answers, onExit }: { spec: ExamSpec; answers: Record<string, string>; onExit: () => void }) {
  const [onlyMisses, setOnlyMisses] = useState(true);
  const correct = spec.questions.filter((q) => isCorrect(q, answers[q.id])).length;
  const pct = Math.round((correct / spec.questions.length) * 100);
  const byDomain = useMemo(
    () =>
      DOMAINS.map((d) => {
        const qs = spec.questions.filter((q) => domainOf(q.objective) === d.id);
        return { d, total: qs.length, ok: qs.filter((q) => isCorrect(q, answers[q.id])).length };
      }).filter((x) => x.total > 0),
    [spec, answers],
  );
  const list = spec.questions.filter((q) => !onlyMisses || !isCorrect(q, answers[q.id]));
  return (
    <div className="focus-col stack">
      <div className="card" style={{ textAlign: "center" }}>
        <span className="eyebrow">{spec.title} · results</span>
        <h1 style={{ margin: "8px 0" }}>{pct}%</h1>
        <p className="muted">
          {correct} of {spec.questions.length} correct. {pct >= 80 ? "Clear of the bar with margin." : pct >= 72 ? "Around the bar — not yet with margin." : "Below the bar. The breakdown shows where to spend tomorrow."}
        </p>
        <div style={{ textAlign: "left", marginTop: 16 }}>
          {byDomain.map(({ d, total, ok }) => (
            <div className="domain-row" key={d.id}>
              <span>{d.short}</span>
              <span className="w">
                {ok}/{total}
              </span>
              <span className="obj-bar">
                <span style={{ flex: ok, background: "var(--good)" }} />
                <span style={{ flex: total - ok, background: "var(--bad-soft)" }} />
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="spread">
        <span className="eyebrow">Review — same day, every miss</span>
        <button className={`toggle ${onlyMisses ? "on" : ""}`} onClick={() => setOnlyMisses(!onlyMisses)}>
          only misses
        </button>
      </div>
      {list.map((q) => (
        <div className="card" key={q.id}>
          <span className="chip">
            <span className="dot" style={{ background: domainById(domainOf(q.objective)).hue }} />
            {q.objective}
          </span>
          {q.scenario !== undefined && <ScenarioBox id={q.scenario} open={false} caseId={q.case} />}
          <p className="q-stem">
            <Inline text={q.stem} />
          </p>
          {selectCount(q) > 1 && <div className="select-n">{selectLabel(q)}. <span className="muted">You chose {decode(answers[q.id]).join(", ") || "nothing"}.</span></div>}
          <div className="options">
            {q.options.map((o) => (
              <div key={o.id} className={`option ${isKeyed(q, o.id) ? "correct" : decode(answers[q.id]).includes(o.id) ? "wrong" : ""}`}>
                <span className="letter">{o.id}</span>
                <span>
                  <Inline text={o.text} />
                </span>
                <span className="why">
                  {o.trap && <span className="chip trap">{DISTRACTORS[o.trap].name}</span>}
                  <span>
                    <Inline text={o.why} />
                  </span>
                </span>
              </div>
            ))}
          </div>
          <p className="lesson" style={{ marginTop: 14 }}>
            {q.lesson} <span className="chip principle">{principleById(q.principle).name}</span>
          </p>
        </div>
      ))}
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="btn primary" onClick={onExit}>
          Done
        </button>
      </div>
    </div>
  );
}
