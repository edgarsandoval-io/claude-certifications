import { useMemo, useState } from "react";
import type { Option, PrincipleId, Question } from "../content/types";
import { DISTRACTORS, PRINCIPLES, principleById } from "../content/principles";
import { objectiveById, domainById, domainOf } from "../content/blueprint";
import type { AttemptContext, Confidence } from "../engine/store";
import { recordAttempt } from "../engine/learning";
import { Inline, Rich } from "./Prose";
import { ScenarioBox } from "./ScenarioBox";
import { encode, isCorrect, isKeyed, selectCount, selectLabel } from "../content/answers";

const LETTERS = ["A", "B", "C", "D", "E"] as const;

function shuffle<T>(arr: T[], seed: number) {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * One scenario question, in the order that builds judgment:
 *   1. choose an answer  2. commit to how sure you are  3. see why EVERY option is right or wrong
 *   4. name the principle at work  5. carry away a one-line lesson.
 * Options are shuffled each time so you learn reasons, not letter positions.
 */
export function QuestionCard({
  q,
  context,
  onDone,
  index,
  total,
}: {
  q: Question;
  context: AttemptContext;
  onDone: (correct: boolean) => void;
  index?: number;
  total?: number;
}) {
  const seed = useMemo(() => Math.floor(Math.random() * 100000), [q.id]);
  const options = useMemo(() => shuffle(q.options, seed), [q, seed]);
  const [picks, setPicks] = useState<Option["id"][]>([]);
  const need = selectCount(q);
  const picked = picks.length === need;
  function pick(id: Option["id"]) {
    if (need === 1) return setPicks([id]);
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < need ? [...p, id] : p));
  }
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [principlePick, setPrinciplePick] = useState<PrincipleId | null>(null);

  const principleChoices = useMemo(() => {
    const others = shuffle(PRINCIPLES.filter((p) => p.id !== q.principle), seed + 1).slice(0, 2);
    return shuffle([principleById(q.principle), ...others], seed + 2);
  }, [q, seed]);

  const correct = isCorrect(q, encode(picks));
  const domain = domainById(domainOf(q.objective));

  function check() {
    setRevealed(true);
  }
  function finish(pp: PrincipleId) {
    setPrinciplePick(pp);
    recordAttempt({ qid: q.id, objective: q.objective, correct, confidence: confidence!, principleOk: pp === q.principle, context });
  }

  const verdict = !revealed
    ? null
    : correct
      ? confidence === "guess"
        ? { cls: "warn", text: "Correct — but a guess. It will come back." }
        : { cls: "good", text: "Correct." }
      : confidence === "sure"
        ? { cls: "bad", text: "Misconception — you were sure. This one returns tomorrow." }
        : { cls: "bad", text: "Not this time. It will come back in two days." };

  return (
    <div className="card fade-in" key={q.id}>
      <div className="spread">
        <span className="chip">
          <span className="dot" style={{ background: domain.hue }} />
          {q.objective} · {objectiveById(q.objective).name}
        </span>
        {index !== undefined && total !== undefined && (
          <span className="muted small">
            {index + 1} / {total}
          </span>
        )}
      </div>
      {q.scenario !== undefined && <ScenarioBox id={q.scenario} caseId={q.case} />}
      <div className="q-stem">
        <Rich text={q.stem} />
      </div>
      {need > 1 && (
        <div className="select-n">
          {selectLabel(q)}. <span className="muted">{revealed ? "Scored all-or-nothing, like the real exam." : `${picks.length} of ${need} chosen`}</span>
        </div>
      )}

      <div className="options">
        {options.map((o, i) => {
          const cls = [
            "option",
            !revealed && picks.includes(o.id) ? "selected" : "",
            revealed && isKeyed(q, o.id) ? "correct" : "",
            revealed && picks.includes(o.id) && !isKeyed(q, o.id) ? "wrong" : "",
          ].join(" ");
          return (
            <button key={o.id} className={cls} disabled={revealed} onClick={() => pick(o.id)}>
              <span className="letter">{LETTERS[i]}</span>
              <span>
                <Inline text={o.text} />
              </span>
              {revealed && (
                <span className="why">
                  {o.trap && <span className="chip trap">{DISTRACTORS[o.trap].name}</span>}
                  <span>
                    <Inline text={o.why} />
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!revealed && (
        <div className="confidence">
          <span className="muted small">How sure are you?</span>
          {(["sure", "unsure", "guess"] as Confidence[]).map((c) => (
            <button key={c} className={`toggle ${confidence === c ? "on" : ""}`} onClick={() => setConfidence(c)} disabled={!picked}>
              {c === "sure" ? "Sure" : c === "unsure" ? "Unsure" : "Guessing"}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button className="btn primary" disabled={!picked || !confidence} onClick={check}>
            Check
          </button>
        </div>
      )}

      {revealed && (
        <div className="stack" style={{ marginTop: 22 }}>
          <div className={`verdict ${verdict!.cls}`}>{verdict!.text}</div>
          {!principlePick ? (
            <div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                Which principle decides this question?
              </div>
              <div className="row">
                {principleChoices.map((p) => (
                  <button key={p.id} className="btn sm" onClick={() => finish(p.id)}>
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="fade-in stack">
              <div className="principle-card">
                <div className="spread">
                  <span className="chip principle">{principleById(q.principle).name}</span>
                  <span className={`small verdict ${principlePick === q.principle ? "good" : "bad"}`}>
                    {principlePick === q.principle ? "You read the question right." : `You picked “${principleById(principlePick).name}”.`}
                  </span>
                </div>
                <div className="koan">“{principleById(q.principle).koan}”</div>
                <p className="lesson">{q.lesson}</p>
              </div>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn primary" onClick={() => onDone(correct)}>
                  Continue →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
