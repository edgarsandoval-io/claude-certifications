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

// ── Schedule ──────────────────────────────────────────
/** Plan days you have finished: the exit ticket is done, or the day's checkpoint or mock was taken. */
export function completedDays(p: Progress): Set<number> {
  const done = new Set(Object.entries(p.days).filter(([, d]) => d.blocks.exit).map(([k]) => Number(k)));
  for (const e of p.exams) {
    const m = /^(?:checkpoint|mock)-(\d+)/.exec(e.id);
    if (m) done.add(Number(m[1]));
  }
  return done;
}

/** The first plan day not finished yet (the last day when every day is finished). */
export function firstOpenDay(p: Progress) {
  const done = completedDays(p);
  for (let d = 1; d <= TOTAL_DAYS; d++) if (!done.has(d)) return d;
  return TOTAL_DAYS;
}

const planFrom = (p: Progress) => Math.min(TOTAL_DAYS, Math.max(1, p.planFromDay ?? 1));

/**
 * The calendar date of every plan day (index 0 = day 1).
 * Without an exam date: one plan day per calendar day from startDate.
 * With one: the plan days from planFromDay on are spread evenly from startDate to the day before the exam,
 * so the last day (the final mock or the rest day) lands right before it. Short on time, some dates get two
 * sessions; long on time, some dates get none.
 */
export function schedule(p: Progress): string[] {
  const from = planFrom(p);
  const left = TOTAL_DAYS - from + 1;
  const span = p.examDate ? daysBetween(p.startDate, p.examDate) : 0; // usable days: startDate … exam − 1
  return Array.from({ length: TOTAL_DAYS }, (_, i) => {
    const k = i + 1 - from;
    if (k < 0 || !p.examDate) return addDays(p.startDate, k);
    if (span <= 1) return p.startDate;
    const offset = left === 1 ? span - 1 : Math.round((k * (span - 1)) / (left - 1));
    return addDays(p.startDate, offset);
  });
}
export const dateOfDay = (p: Progress, day: number) => schedule(p)[day - 1];

/**
 * Which plan day is "today": the first unfinished day scheduled for today or earlier (so you catch up in
 * order); when those are all done, the last day scheduled for today or earlier.
 */
export function currentDay(p: Progress) {
  const dates = schedule(p);
  const today = todayISO();
  const done = completedDays(p);
  let last = planFrom(p);
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    if (dates[d - 1] > today) break;
    if (!done.has(d)) return d;
    last = d;
  }
  return last;
}

/** Unfinished days whose date has already passed (today's sessions don't count). */
export function daysBehind(p: Progress) {
  const dates = schedule(p);
  const today = todayISO();
  const done = completedDays(p);
  let n = 0;
  for (let d = 1; d <= TOTAL_DAYS; d++) if (dates[d - 1] < today && !done.has(d)) n++;
  return n;
}

/** Fit the unfinished part of the plan between today and the exam (or one day each from today, without one). */
export function refitPlan(examDate?: string | null) {
  update((d) => {
    if (examDate !== undefined) d.examDate = examDate;
    d.startDate = todayISO();
    d.planFromDay = firstOpenDay(d);
  });
}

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
