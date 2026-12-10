import { useEffect, useState } from "react";
import { PLAN, STUDY_DAYS, TOTAL_DAYS } from "../content/plan";
import { TRACK, TRACKS, isArch, switchTrack } from "../content/track";
import { DAYS } from "../content";
import { DOMAINS, OBJECTIVES, domainById } from "../content/blueprint";
import { PRINCIPLES } from "../content/principles";
import { StonePath } from "../components/StonePath";
import { Enso } from "../components/Enso";
import { dayState, isPreview, resetProgress, update, useProgress } from "../engine/store";
import { currentDay, dateOfDay, dueCards, dueRetries, misconceptions, objectiveMastery, MASTERY_COLOR, readiness } from "../engine/learning";
import { navigate } from "../router";

export function Home() {
  const p = useProgress();
  const today = currentDay(p);
  const plan = PLAN[today - 1];
  const ds = dayState(p, today);
  const blocksDone = Object.keys(ds.blocks).length;
  const completed = new Set(Object.entries(p.days).filter(([, d]) => d.blocks.exit).map(([k]) => Number(k)));
  for (const e of p.exams) {
    const m = /^(?:checkpoint|mock)-(\d+)/.exec(e.id);
    if (m) completed.add(Number(m[1]));
  }
  const due = dueCards(p, Object.keys(p.cards)).length + dueRetries(p).length;
  const mis = misconceptions(p).length;
  const principleAtts = p.attempts.filter((a) => a.principleOk !== undefined);
  const principleRate = principleAtts.length ? Math.round((principleAtts.filter((a) => a.principleOk).length / principleAtts.length) * 100) : null;
  const weights = Object.fromEntries(DOMAINS.map((d) => [d.id, d.weight]));
  const ready = readiness(p, weights);
  const [health, setHealth] = useState<{ keyConfigured: boolean } | null>(null);
  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then(setHealth).catch(() => setHealth(null));
  }, []);
  const dateLabel = new Date(dateOfDay(p, today) + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const begin = () => navigate(plan.kind === "study" || DAYS[today] ? `/day/${today}` : `/exam/${today}`);

  return (
    <div className="stack" style={{ gap: 24 }}>
      <section className="card hero fade-in">
        <div>
          <span className="eyebrow">
            {TRACK.short} · Day {today} of {TOTAL_DAYS} · {dateLabel}
          </span>
          <h1 style={{ margin: "10px 0 10px" }}>{plan.title}</h1>
          <p className="muted" style={{ maxWidth: 560 }}>{plan.focus}</p>
          <div className="row" style={{ margin: "14px 0 20px" }}>
            {plan.domains.slice(0, 4).map((d) => (
              <span key={d} className="chip">
                <span className="dot" style={{ background: domainById(d).hue }} />
                {domainById(d).name}
              </span>
            ))}
          </div>
          <div className="row">
            <button className="btn primary" onClick={begin}>
              {blocksDone === 0 ? "Begin today's session" : blocksDone >= 5 ? "Review today" : "Continue session"} →
            </button>
            <span className="muted small">{plan.kind === "rest" ? "a few minutes" : plan.kind === "mock" ? (isArch ? "60 questions · 120 min" : "70 questions · 120 min") : plan.kind === "checkpoint" ? "timed mini-mock" : "≈ 45 minutes"}</span>
          </div>
        </div>
        <Enso done={blocksDone} />
      </section>

      <section className="card fade-in spread" style={{ padding: "12px 18px" }}>
        <span className="muted small">
          You are on the <b>{TRACK.short}</b> path ({TRACK.code}). Each path keeps its own plan, cards and results.
        </span>
        {TRACKS.filter((t) => t.id !== TRACK.id).map((t) => (
          <button key={t.id} className="btn sm" onClick={() => switchTrack(t.id)}>
            Switch to {t.short} →
          </button>
        ))}
      </section>

      <section className="card fade-in" style={{ padding: "18px 18px 8px" }}>
        <div className="spread" style={{ padding: "0 10px" }}>
          <span className="eyebrow">The path</span>
          <span className="muted small">{STUDY_DAYS} days of study · {TOTAL_DAYS - STUDY_DAYS} days of checkpoints and mock exams</span>
        </div>
        <StonePath today={today} completed={completed} onPick={(d) => navigate(PLAN[d - 1].kind === "mock" || !DAYS[d] ? `/exam/${d}` : `/day/${d}`)} />
      </section>

      <div className="grid-2">
        <section className="card fade-in">
          <div className="spread">
            <span className="eyebrow">Mastery by domain</span>
            <span className="muted small">weighted readiness {ready}%</span>
          </div>
          <div style={{ marginTop: 12 }}>
            {DOMAINS.map((d) => (
              <div className="domain-row" key={d.id}>
                <span className="row" style={{ gap: 8 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: d.hue, display: "inline-block" }} />
                  {d.short}
                </span>
                <span className="w">{d.weight}%</span>
                <span className="obj-bar">
                  {OBJECTIVES.filter((o) => o.domain === d.id).map((o) => (
                    <span key={o.id} title={`${o.id} ${o.name}: ${objectiveMastery(p, o.id)}`} style={{ background: MASTERY_COLOR[objectiveMastery(p, o.id)] }} />
                  ))}
                </span>
              </div>
            ))}
          </div>
          <div className="legend">
            <span><i style={{ background: MASTERY_COLOR.unseen }} />unseen</span>
            <span><i style={{ background: MASTERY_COLOR.learning }} />learning</span>
            <span><i style={{ background: MASTERY_COLOR.shaky }} />shaky</span>
            <span><i style={{ background: MASTERY_COLOR.validated }} />validated (right on 2+ days)</span>
          </div>
        </section>

        <section className="card fade-in stack">
          <span className="eyebrow">Mindset</span>
          <div className="row" style={{ gap: 28 }}>
            <div className="stat"><b>{due}</b><span>due for recall</span></div>
            <div className="stat"><b style={{ color: mis ? "var(--bad)" : undefined }}>{mis}</b><span>misconceptions</span></div>
            <div className="stat"><b>{principleRate === null ? "—" : `${principleRate}%`}</b><span>principles named right</span></div>
          </div>
          <p className="muted small">
            A <em>misconception</em> is an answer you were sure of and got wrong. They return first in Recall until you get them right twice.
          </p>
          <div className="principle-card">
            {(() => {
              const pr = PRINCIPLES[(today - 1) % PRINCIPLES.length];
              return (
                <>
                  <span className="chip principle">Today's kōan</span>
                  <div className="koan">“{pr.koan}”</div>
                  <span className="small muted">{pr.name}</span>
                </>
              );
            })()}
          </div>
          <div className="row small muted">
            <span className="chip">
              <span className="dot" style={{ background: health?.keyConfigured ? "var(--good)" : "var(--warn)" }} />
              {health === null ? "lab runner offline" : health.keyConfigured ? "API key configured" : "no API key yet (labs)"}
            </span>
            {!isPreview() && (
              <button
                className="btn ghost sm"
                onClick={() => confirm("Erase all saved progress — cards, answers, re-tests and exam results? This can't be undone.") && resetProgress()}
              >
                Reset progress
              </button>
            )}
            <label className="row" style={{ gap: 6 }}>
              start
              <input type="date" value={p.startDate} onChange={(e) => update((d) => { d.startDate = e.target.value; })} />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}
