import { useState } from "react";
import { DISTRACTORS, PRINCIPLES } from "../content/principles";
import { allFlashcards, allQuestions } from "../content";
import { DOMAINS, OBJECTIVES, domainById, domainOf } from "../content/blueprint";
import { PLAN } from "../content/plan";
import { Inline } from "../components/Prose";
import { GLOSSARY, peek } from "../components/terms";
import { useProgress } from "../engine/store";
import { objectiveMastery, MASTERY_COLOR } from "../engine/learning";
import { navigate } from "../router";
import type { DistractorKind } from "../content/types";

type Tab = "principles" | "traps" | "glossary" | "blueprint";

export function Library({ tab = "principles" }: { tab?: string }) {
  const t = (["principles", "traps", "glossary", "blueprint"].includes(tab) ? tab : "principles") as Tab;
  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="spread">
        <div>
          <span className="eyebrow">Library</span>
          <h1 style={{ marginTop: 6 }}>{{ principles: "The twelve principles", traps: "Field guide to wrong answers", glossary: "Glossary", blueprint: "Exam blueprint" }[t]}</h1>
        </div>
        <div className="seg">
          {(["principles", "traps", "glossary", "blueprint"] as Tab[]).map((x) => (
            <button key={x} className={t === x ? "on" : ""} onClick={() => navigate(`/library/${x}`)}>
              {x[0].toUpperCase() + x.slice(1)}
            </button>
          ))}
        </div>
      </div>
      {t === "principles" && <Principles />}
      {t === "traps" && <Traps />}
      {t === "glossary" && <Glossary />}
      {t === "blueprint" && <Blueprint />}
    </div>
  );
}

function Principles() {
  const p = useProgress();
  const qs = allQuestions();
  return (
    <>
      <p className="muted" style={{ maxWidth: 680 }}>
        The exam rewards the same reasoning moves again and again. Each question you answer is tagged with the one that decides it; these counts show how often you've named it correctly.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
        {PRINCIPLES.map((pr) => {
          const ids = new Set(qs.filter((q) => q.principle === pr.id).map((q) => q.id));
          const atts = p.attempts.filter((a) => ids.has(a.qid) && a.principleOk !== undefined);
          const ok = atts.filter((a) => a.principleOk).length;
          return (
            <div className="principle-card" key={pr.id}>
              <div className="spread">
                <strong>{pr.name}</strong>
                <span className="small muted">{atts.length ? `${ok}/${atts.length}` : "not met yet"}</span>
              </div>
              <div className="koan">“{pr.koan}”</div>
              <p className="small" style={{ color: "var(--ink-2)" }}>{pr.meaning}</p>
              <div className="row" style={{ gap: 6 }}>
                {pr.tells.map((t) => (
                  <span key={t} className="chip">{t}</span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Traps() {
  const qs = allQuestions();
  const counts = new Map<DistractorKind, number>();
  qs.forEach((q) => q.options.forEach((o) => o.trap && counts.set(o.trap, (counts.get(o.trap) ?? 0) + 1)));
  return (
    <>
      <p className="muted" style={{ maxWidth: 680 }}>
        Wrong options on scenario exams aren't random — they come in a few recognizable shapes. Learn to name the shape and you can eliminate options before you know the topic perfectly.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
        {(Object.entries(DISTRACTORS) as [DistractorKind, { name: string; how: string }][]).map(([k, d]) => {
          const example = qs.flatMap((q) => q.options.filter((o) => o.trap === k).map((o) => o.text))[0];
          return (
            <div className="principle-card" key={k}>
              <div className="spread">
                <span className="chip trap">{d.name}</span>
                <span className="small muted">{counts.get(k) ?? 0} in your bank</span>
              </div>
              <p style={{ margin: "10px 0 8px" }}>{d.how}</p>
              {example && (
                <p className="small muted" style={{ borderLeft: "2px solid var(--line-strong)", paddingLeft: 10, margin: 0 }}>
                  e.g. “<Inline text={example} />”
                </p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Glossary() {
  const [q, setQ] = useState("");
  const cards = allFlashcards().filter((c) => (c.front + " " + c.back).toLowerCase().includes(q.toLowerCase()));
  const terms = GLOSSARY.filter((e) => [e.term, ...(e.aliases ?? []), e.def].join(" ").toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.term.localeCompare(b.term));
  return (
    <>
      <input type="search" placeholder="Search terms…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 360 }} />
      <span className="eyebrow">Terms · {terms.length}</span>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
        {terms.map((e) => (
          <button key={e.term} className="principle-card term-card" onClick={() => peek(e)}>
            <strong style={{ display: "block", marginBottom: 6 }}>{e.term}</strong>
            <span className="small" style={{ color: "var(--ink-2)" }}>
              <Inline text={e.def} />
            </span>
          </button>
        ))}
      </div>
      <span className="eyebrow" style={{ marginTop: 12 }}>Flashcards · {cards.length}</span>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
        {cards.map((c) => (
          <div key={c.id} className="principle-card" style={{ borderTop: `3px solid ${domainById(domainOf(c.objective)).hue}` }}>
            <div className="spread small muted">
              <span>{c.kind}</span>
              <span>{c.objective}</span>
            </div>
            <strong style={{ display: "block", margin: "6px 0" }}>
              <Inline text={c.front} />
            </strong>
            <span className="small" style={{ color: "var(--ink-2)" }}>
              <Inline text={c.back} />
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function Blueprint() {
  const p = useProgress();
  return (
    <div className="stack">
      {DOMAINS.map((d) => (
        <section key={d.id} className="card" style={{ borderLeft: `4px solid ${d.hue}` }}>
          <div className="spread">
            <h3>
              Domain {d.id} · {d.name}
            </h3>
            <span className="chip">{d.weight}% of the exam</span>
          </div>
          {OBJECTIVES.filter((o) => o.domain === d.id).map((o) => {
            const days = PLAN.filter((x) => x.kind === "study" && x.objectives.includes(o.id)).map((x) => x.day);
            const m = objectiveMastery(p, o.id);
            return (
              <div key={o.id} style={{ marginTop: 14 }}>
                <div className="spread">
                  <strong>
                    {o.id} {o.name}
                  </strong>
                  <span className="row small muted">
                    {days.length > 0 && <span>day {days.join(", ")}</span>}
                    <span className="chip">
                      <span className="dot" style={{ background: MASTERY_COLOR[m] }} />
                      {m}
                    </span>
                  </span>
                </div>
                <p className="small muted" style={{ margin: "4px 0 0" }}>{o.measures}</p>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
