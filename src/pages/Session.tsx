import { useMemo, useState } from "react";
import { PLAN } from "../content/plan";
import { DAYS, allFlashcards, questionById } from "../content";
import { domainById, objectiveById } from "../content/blueprint";
import { VISUALS } from "../visuals";
import { Prose, Inline } from "../components/Prose";
import { TermScope } from "../components/terms";
import { LayerChip } from "../visuals/layers";
import { QuestionCard } from "../components/QuestionCard";
import { FlashcardDeck } from "../components/Flashcards";
import { LabBlock } from "../components/LabBlock";
import { Enso } from "../components/Enso";
import { dayState, getProgress, markBlock, useProgress, type BlockId } from "../engine/store";
import { dueCards, dueRetries, misconceptions, objectiveMastery, MASTERY_COLOR } from "../engine/learning";
import { navigate } from "../router";
import type { Question } from "../content/types";

const BLOCKS: { id: BlockId; name: string; minutes: number }[] = [
  { id: "recall", name: "Recall", minutes: 8 },
  { id: "learn", name: "Learn", minutes: 12 },
  { id: "reason", name: "Reason", minutes: 12 },
  { id: "lab", name: "Lab", minutes: 8 },
  { id: "exit", name: "Exit ticket", minutes: 5 },
];

export function Session({ day, block, concept = 0 }: { day: number; block?: BlockId; concept?: number }) {
  const p = useProgress();
  const plan = PLAN[day - 1];
  const content = DAYS[day];
  const ds = dayState(p, day);
  const firstOpen = BLOCKS.find((b) => !ds.blocks[b.id])?.id ?? "exit";
  const current = block ?? firstOpen;
  const go = (b: BlockId) => navigate(`/day/${day}/${b}`);
  const next = (b: BlockId) => {
    markBlock(day, b);
    const i = BLOCKS.findIndex((x) => x.id === b);
    if (i < BLOCKS.length - 1) go(BLOCKS[i + 1].id);
    else navigate(`/day/${day}/done`);
  };

  if (!content) {
    return (
      <div className="focus-col card" style={{ textAlign: "center" }}>
        <span className="eyebrow">Day {day}</span>
        <h1 style={{ margin: "10px 0" }}>{plan.title}</h1>
        <p className="muted">{plan.focus}</p>
        <p>This day's material is still being written. It will appear here automatically.</p>
        <button className="btn" onClick={() => navigate("/")}>Back to the path</button>
      </div>
    );
  }

  return (
    <div>
      <div className="focus-col session-head" style={{ textAlign: "center", marginBottom: 26 }}>
        <span className="eyebrow">
          Day {day} ·{" "}
          {plan.domains.map((d) => (
            <span key={d} style={{ color: domainById(d).hue }}>
              {domainById(d).name}{" "}
            </span>
          ))}
        </span>
        <h1 style={{ marginTop: 8 }}>{plan.title}</h1>
      </div>
      <nav className="stepper" aria-label="Session blocks">
        {BLOCKS.map((b, i) => (
          <span key={b.id} style={{ display: "contents" }}>
            {i > 0 && <span className="step-line" />}
            <button className={`step ${ds.blocks[b.id] ? "done" : ""} ${current === b.id ? "current" : ""}`} onClick={() => go(b.id)}>
              <span className="stone" />
              {b.name}
            </button>
          </span>
        ))}
      </nav>
      <div className={current === "lab" ? "focus-col wide" : "focus-col"}>
        {current === "recall" && <RecallBlock day={day} onDone={() => next("recall")} key={`r${day}`} />}
        {current === "learn" && <LearnBlock day={day} start={concept} onDone={() => next("learn")} key={`l${day}-${concept}`} />}
        {current === "reason" && <QuestionsBlock title="Reason" intro="Four scenarios. Choose, commit to your confidence, then read why every option is right or wrong." questions={content.reason} context="reason" onDone={() => next("reason")} key={`q${day}`} />}
        {current === "lab" &&
          (content.lab ? (
            <LabBlock lab={content.lab} day={day} onDone={() => next("lab")} key={`lab${day}`} />
          ) : (
            <div className="card">No lab today. <button className="btn" onClick={() => next("lab")}>Continue</button></div>
          ))}
        {current === "exit" && <QuestionsBlock title="Exit ticket" intro="Three new scenarios on today's objectives. This is where today's learning gets validated." questions={content.exit} context="exit" onDone={() => next("exit")} key={`e${day}`} />}
      </div>
    </div>
  );
}

// ── Recall ─────────────────────────────────────────────
export function RecallBlock({ day, onDone }: { day: number; onDone: () => void }) {
  // Snapshot what's due when the block opens, so grading doesn't reshuffle the list under you.
  const [snapshot] = useState(() => {
    const p = getProgress();
    const cardIds = new Set(dueCards(p, Object.keys(p.cards)));
    const cards = allFlashcards().filter((c) => cardIds.has(c.id)).slice(0, 25);
    const mis = new Set(misconceptions(p).map((a) => a.qid));
    const retries = dueRetries(p)
      .sort((a, b) => Number(mis.has(b)) - Number(mis.has(a)))
      .map((id) => questionById(id))
      .filter((q): q is Question => Boolean(q))
      .slice(0, 6);
    return { cards, retries };
  });
  const [phase, setPhase] = useState<"retries" | "cards" | "done">(snapshot.retries.length ? "retries" : snapshot.cards.length ? "cards" : "done");
  const [qi, setQi] = useState(0);

  if (phase === "done" || (snapshot.cards.length === 0 && snapshot.retries.length === 0)) {
    return (
      <div className="card fade-in">
        <span className="eyebrow">Recall</span>
        {day === 1 && snapshot.cards.length === 0 ? (
          <>
            <h2 style={{ margin: "8px 0 14px" }}>How Kōan works</h2>
            <Prose
              paragraphs={[
                "Every day has the same five blocks, about 45 minutes in total. **Recall** brings back what's due from earlier days. **Learn** is light theory, one idea at a time, with a picture only where a picture teaches. **Reason** is where the real training happens: exam-style scenarios where you also say how sure you are. **Lab** is real code against the API — you predict before you run. **Exit ticket** validates today.",
                "Two things make this more than flashcards. First, **confidence**: being wrong while sure is a *misconception* — the most dangerous thing to carry into the exam — so those come back first. Second, **principles**: after every question you name the principle that decides it. The exam rewards a handful of reasoning moves over and over; this is how you make them reflexive.",
                "Nothing is due yet — the first session starts clean.",
              ]}
            />
          </>
        ) : (
          <>
            <h2 style={{ margin: "8px 0 10px" }}>{snapshot.cards.length + snapshot.retries.length ? "Recall complete" : "Nothing due today"}</h2>
            <p className="muted">{snapshot.cards.length + snapshot.retries.length ? "What you just recalled moves further out on the schedule; what you missed comes back sooner." : "Your earlier material isn't due yet. That's spacing working."}</p>
          </>
        )}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn primary" onClick={onDone}>Continue to Learn →</button>
        </div>
      </div>
    );
  }

  if (phase === "retries") {
    const q = snapshot.retries[qi];
    return (
      <div className="stack">
        <p className="muted small" style={{ textAlign: "center" }}>Re-tests: questions you missed or guessed. Misconceptions first.</p>
        <QuestionCard
          key={q.id}
          q={q}
          context="recall"
          index={qi}
          total={snapshot.retries.length}
          onDone={() => {
            if (qi + 1 < snapshot.retries.length) setQi(qi + 1);
            else setPhase(snapshot.cards.length ? "cards" : "done");
          }}
        />
      </div>
    );
  }

  return (
    <div className="stack">
      <p className="muted small" style={{ textAlign: "center" }}>{snapshot.cards.length} cards are due. Recall each before you flip.</p>
      <FlashcardDeck cards={snapshot.cards} onFinish={() => setPhase("done")} />
    </div>
  );
}

// ── Learn ──────────────────────────────────────────────
function LearnBlock({ day, start, onDone }: { day: number; start: number; onDone: () => void }) {
  const content = DAYS[day];
  const [i, setI] = useState(Math.min(start, content.concepts.length - 1));
  const [lockIn, setLockIn] = useState(false);
  if (lockIn) {
    return (
      <div className="stack fade-in">
        <div style={{ textAlign: "center" }}>
          <span className="eyebrow">Lock in</span>
          <p className="muted" style={{ marginTop: 6 }}>Today's {content.flashcards.length} cards, once now. They'll come back on a schedule.</p>
        </div>
        <FlashcardDeck cards={content.flashcards} onFinish={onDone} />
      </div>
    );
  }
  const c = content.concepts[i];
  const V = c.visual ? VISUALS[c.visual] : undefined;
  return (
    <article className="card fade-in" key={c.id}>
      <div className="spread">
        <span className="eyebrow">
          Concept {i + 1} of {content.concepts.length} · {c.objective} {objectiveById(c.objective).name}
        </span>
      </div>
      <div className="layer-row">
        Applies to
        {c.layers.map((l) => <LayerChip key={l} id={l} />)}
      </div>
      <h2 style={{ marginTop: 10 }}>{c.title}</h2>
      <p className="key-idea">{c.keyIdea}</p>
      {V && (
        <figure className="visual" style={{ margin: "0 0 24px" }}>
          <V.C />
          <figcaption className="visual-caption">{V.caption}</figcaption>
        </figure>
      )}
      <TermScope.Provider value={true}>
        <Prose paragraphs={c.body} />
        {c.examLens && (
          <div className="exam-lens">
            <span className="eyebrow">On the exam</span>
            <Inline text={c.examLens} />
          </div>
        )}
      </TermScope.Provider>
      <div className="spread" style={{ marginTop: 24 }}>
        <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>← Previous</button>
        {i + 1 < content.concepts.length ? (
          <button className="btn primary" onClick={() => setI(i + 1)}>Next concept →</button>
        ) : (
          <button className="btn primary" onClick={() => setLockIn(true)}>Lock in today's cards →</button>
        )}
      </div>
    </article>
  );
}

// ── Reason / Exit ──────────────────────────────────────
function QuestionsBlock({ title, intro, questions, context, onDone }: { title: string; intro: string; questions: Question[]; context: "reason" | "exit"; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [score, setScore] = useState<boolean[]>([]);
  const p = useProgress();
  const objectives = useMemo(() => [...new Set(questions.map((q) => q.objective))], [questions]);

  if (i >= questions.length) {
    const right = score.filter(Boolean).length;
    return (
      <div className="card fade-in" style={{ textAlign: "center" }}>
        {context === "exit" && (
          <div style={{ display: "grid", placeItems: "center", marginBottom: 6 }}>
            <Enso done={5} />
          </div>
        )}
        <span className="eyebrow">{title}</span>
        <h2 style={{ margin: "8px 0" }}>
          {right} of {questions.length}
        </h2>
        <div className="row" style={{ justifyContent: "center", margin: "14px 0" }}>
          {objectives.map((o) => {
            const m = objectiveMastery(p, o);
            return (
              <span key={o} className="chip">
                <span className="dot" style={{ background: MASTERY_COLOR[m] }} />
                {o} {objectiveById(o).name} · {m}
              </span>
            );
          })}
        </div>
        <p className="muted small" style={{ maxWidth: 520, margin: "0 auto 18px" }}>
          {context === "exit"
            ? "An objective turns validated only after you answer it correctly on two different days. Misses and guesses are already scheduled to come back."
            : "Misses and guesses are scheduled as re-tests in your Recall block."}
        </p>
        <button className="btn primary" onClick={onDone}>{context === "exit" ? "Close the day" : "Continue →"}</button>
      </div>
    );
  }
  return (
    <div className="stack">
      {i === 0 && <p className="muted small" style={{ textAlign: "center" }}>{intro}</p>}
      <QuestionCard
        key={questions[i].id}
        q={questions[i]}
        context={context}
        index={i}
        total={questions.length}
        onDone={(ok) => {
          setScore((s) => [...s, ok]);
          setI(i + 1);
        }}
      />
    </div>
  );
}

export function DayDone({ day }: { day: number }) {
  const plan = PLAN[day - 1];
  const nextPlan = PLAN[day];
  return (
    <div className="focus-col card fade-in" style={{ textAlign: "center" }}>
      <div style={{ display: "grid", placeItems: "center" }}>
        <Enso done={5} />
      </div>
      <h1 style={{ margin: "12px 0 8px" }}>Day {day} is closed.</h1>
      <p className="muted">{plan.title} — done. Rest is part of the method: spacing only works if there is space.</p>
      {plan.kind === "checkpoint" && (
        <div className="principle-card" style={{ margin: "18px auto 0", maxWidth: 460 }}>
          <b>Today is also a checkpoint.</b>
          <p className="small muted" style={{ margin: "6px 0 10px" }}>Rest a few minutes first, then sit it under exam conditions.</p>
          <button className="btn accent" onClick={() => navigate(`/exam/${day}`)}>Go to the checkpoint →</button>
        </div>
      )}
      {nextPlan && (
        <p style={{ marginTop: 18 }}>
          Tomorrow: <strong>{nextPlan.title}</strong>
        </p>
      )}
      <button className="btn primary" style={{ marginTop: 12 }} onClick={() => navigate("/")}>Back to the path</button>
    </div>
  );
}
