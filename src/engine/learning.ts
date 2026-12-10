/**
 * The learning engine: spaced repetition, question re-tests, and mastery.
 *
 * Design choices (each has a reason):
 * - Intervals are short (1, 2, 4, 7, 12 days) because the whole horizon is 20 days.
 * - Wrong answers come back as re-tests. "Sure but wrong" (a misconception) comes back first —
 *   it is the most dangerous state to walk into an exam with.
 * - A correct guess is not knowledge: it is re-tested too.
 * - An objective is only "validated" when you got it right on two different days, and your most
 *   recent attempt was right. One good session is not proof of learning; spacing is.
 */
import { OBJECTIVES } from "../content/blueprint";
import { TOTAL_DAYS } from "../content/plan";
import type { ObjectiveId } from "../content/types";
import { update, type Attempt, type AttemptContext, type Confidence, type Progress } from "./store";

const INTERVALS = [0, 1, 2, 4, 7, 12];

export const todayISO = () => toISO(new Date());
export function toISO(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return toISO(new Date(y, m - 1, d + n));
}
export function daysBetween(a: string, b: string) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** Which plan day is "today" (1-based, clamped to the plan's length). */
export function currentDay(p: Progress) {
  return Math.min(TOTAL_DAYS, Math.max(1, daysBetween(p.startDate, todayISO()) + 1));
}
export const dateOfDay = (p: Progress, day: number) => addDays(p.startDate, day - 1);

// ── Flashcards ────────────────────────────────────────
export type Grade = "again" | "hard" | "good" | "easy";

export function gradeCard(cardId: string, grade: Grade) {
  update((d) => {
    const today = todayISO();
    const c = d.cards[cardId] ?? { box: 0, due: today, reviews: 0, lapses: 0 };
    c.reviews++;
    if (grade === "again") {
      c.box = 0;
      c.lapses++;
      c.due = today;
    } else if (grade === "hard") {
      c.box = Math.max(1, c.box);
      c.due = addDays(today, 1);
    } else {
      c.box = Math.min(INTERVALS.length - 1, c.box + (grade === "easy" ? 2 : 1));
      c.due = addDays(today, INTERVALS[c.box]);
    }
    d.cards[cardId] = c;
  });
}

export function dueCards(p: Progress, introducedIds: string[]) {
  const today = todayISO();
  return introducedIds.filter((id) => p.cards[id] && p.cards[id].due <= today);
}

// ── Questions ─────────────────────────────────────────
export function recordAttempt(a: Omit<Attempt, "at">) {
  update((d) => {
    d.attempts.push({ ...a, at: new Date().toISOString() });
    if (a.context === "mock") return; // mocks are measured separately; their misses go to review
    const today = todayISO();
    const r = d.retries[a.qid];
    if (!a.correct) {
      // Misconceptions come back tomorrow; honest misses in two days.
      d.retries[a.qid] = { due: addDays(today, a.confidence === "sure" ? 1 : 2), streak: 0, retired: false };
    } else if (r && !r.retired) {
      r.streak++;
      if (r.streak >= 2) r.retired = true;
      else r.due = addDays(today, 4);
    } else if (a.confidence === "guess") {
      d.retries[a.qid] = { due: addDays(today, 3), streak: 0, retired: false }; // a lucky guess is not knowledge
    }
  });
}

export function dueRetries(p: Progress) {
  const today = todayISO();
  return Object.entries(p.retries)
    .filter(([, r]) => !r.retired && r.due <= today)
    .map(([qid]) => qid);
}

/** Pending misconceptions: last attempt was confidently wrong and not yet corrected. */
export function misconceptions(p: Progress) {
  const last = new Map<string, Attempt>();
  for (const a of p.attempts) last.set(a.qid, a);
  return [...last.values()].filter((a) => !a.correct && a.confidence === "sure");
}

// ── Mastery ───────────────────────────────────────────
export type Mastery = "unseen" | "learning" | "shaky" | "validated";

export function objectiveMastery(p: Progress, objective: ObjectiveId): Mastery {
  const atts = p.attempts.filter((a) => a.objective === objective && a.context !== "mock");
  if (atts.length === 0) return "unseen";
  const last3 = atts.slice(-3);
  const lastByQ = new Map<string, Attempt>();
  for (const a of atts) lastByQ.set(a.qid, a);
  const pendingMisconception = [...lastByQ.values()].some((a) => !a.correct && a.confidence === "sure");
  const correctDays = new Set(atts.filter((a) => a.correct && a.confidence !== "guess").map((a) => a.at.slice(0, 10)));
  if (pendingMisconception || last3.filter((a) => a.correct).length < Math.ceil(last3.length / 2)) return "shaky";
  if (correctDays.size >= 2 && atts[atts.length - 1].correct) return "validated";
  return "learning";
}

export const MASTERY_COLOR: Record<Mastery, string> = {
  unseen: "var(--line)",
  learning: "var(--warn)",
  shaky: "var(--bad)",
  validated: "var(--good)",
};
const MASTERY_SCORE: Record<Mastery, number> = { unseen: 0, shaky: 0.25, learning: 0.55, validated: 1 };

/** A rough readiness score weighted like the exam blueprint (not a predicted exam score). */
export function readiness(p: Progress, domainWeights: Record<number, number>) {
  let total = 0;
  for (const [dom, weight] of Object.entries(domainWeights)) {
    const objs = OBJECTIVES.filter((o) => o.domain === Number(dom));
    const avg = objs.reduce((s, o) => s + MASTERY_SCORE[objectiveMastery(p, o.id)], 0) / objs.length;
    total += avg * weight;
  }
  return Math.round(total);
}

export type { Confidence, AttemptContext };
