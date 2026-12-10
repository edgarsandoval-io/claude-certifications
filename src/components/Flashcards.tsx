import { useEffect, useState } from "react";
import type { Flashcard } from "../content/types";
import { domainById, domainOf } from "../content/blueprint";
import { gradeCard, type Grade } from "../engine/learning";
import { Inline } from "./Prose";

const GRADES: { g: Grade; label: string; hint: string; key: string }[] = [
  { g: "again", label: "Again", hint: "didn't know", key: "1" },
  { g: "hard", label: "Hard", hint: "tomorrow", key: "2" },
  { g: "good", label: "Good", hint: "spaced", key: "3" },
  { g: "easy", label: "Easy", hint: "longer", key: "4" },
];

/**
 * Recall before reveal: you see the front, retrieve the answer in your head, flip, then grade
 * yourself honestly. "Again" puts the card back at the end of this deck — you finish a deck only
 * when you've recalled every card at least once.
 */
export function FlashcardDeck({ cards, onFinish }: { cards: Flashcard[]; onFinish: () => void }) {
  const [queue, setQueue] = useState(cards);
  const [flipped, setFlipped] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const card = queue[0];

  function grade(g: Grade) {
    if (!card) return;
    gradeCard(card.id, g);
    setFlipped(false);
    setQueue((q) => (g === "again" ? [...q.slice(1), q[0]] : q.slice(1)));
    if (g !== "again") setDoneCount((n) => n + 1);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
      const hit = GRADES.find((x) => x.key === e.key);
      if (hit && flipped) grade(hit.g);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (queue.length === 0) onFinish();
  }, [queue.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!card) return null;
  const hue = domainById(domainOf(card.objective)).hue;

  return (
    <div className="stack">
      <div className="spread small muted">
        <span>
          {doneCount} of {cards.length} recalled
        </span>
        <span>
          <kbd>space</kbd> flip · <kbd>1</kbd>–<kbd>4</kbd> grade
        </span>
      </div>
      <div className="flash-wrap" onClick={() => setFlipped((f) => !f)}>
        <div className={`flash ${flipped ? "flipped" : ""}`}>
          <div className="flash-face" style={{ borderTop: `3px solid ${hue}` }}>
            <span className="eyebrow">{card.kind}</span>
            <div className="flash-front-text" style={{ marginTop: 10 }}>
              <Inline text={card.front} />
            </div>
            <span className="muted small" style={{ marginTop: "auto" }}>
              Answer in your head, then flip.
            </span>
          </div>
          <div className="flash-face back" style={{ borderTop: `3px solid ${hue}` }}>
            <span className="eyebrow">{card.front.replace(/\*\*/g, "")}</span>
            <div className="flash-back-text" style={{ marginTop: 10 }}>
              <Inline text={card.back} />
            </div>
          </div>
        </div>
      </div>
      {flipped ? (
        <div className="grades fade-in">
          {GRADES.map((x) => (
            <button key={x.g} className="grade" onClick={() => grade(x.g)}>
              <b>{x.label}</b>
              <span>{x.hint}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="row" style={{ justifyContent: "center", marginTop: 16 }}>
          <button className="btn" onClick={() => setFlipped(true)}>
            Flip
          </button>
        </div>
      )}
    </div>
  );
}
