import type { Question } from "./types";
import { DOMAINS, domainOf } from "./blueprint";
import { isArch } from "./track";

/**
 * Exam banks. Checkpoint and mock questions are NEW scenarios — never ones you've already seen
 * in a session — so they measure transfer, not recognition. Banks register here as they're written.
 */
interface BankModule {
  mock?: Question[];
  checkpoint?: Record<number, Question[]>;
  /** Architect path: the guide's own sample questions. */
  official?: Question[];
}
/** Every file in ./banks registers itself (one file per domain group). */
const devBanks = import.meta.glob("./banks/*.ts", { eager: true }) as Record<string, BankModule>;
const archBanks = import.meta.glob("./arch/banks/*.ts", { eager: true }) as Record<string, BankModule>;
const bankModules = Object.values(isArch ? archBanks : devBanks);
const OFFICIAL: Question[] = bankModules.flatMap((m) => m.official ?? []);
export const MOCK_BANK: Question[] = bankModules.flatMap((m) => m.mock ?? []);
export const CHECKPOINT_BANK: Record<number, Question[]> = {};
for (const m of bankModules) {
  for (const [day, qs] of Object.entries(m.checkpoint ?? {})) {
    (CHECKPOINT_BANK[Number(day)] ??= []).push(...qs);
  }
}
for (const day of Object.keys(CHECKPOINT_BANK)) {
  if (!isArch) CHECKPOINT_BANK[Number(day)] = seededShuffle(CHECKPOINT_BANK[Number(day)], Number(day));
}

export interface ExamSpec {
  id: string;
  title: string;
  minutes: number;
  questions: Question[];
  context: "checkpoint" | "mock";
}

function seededShuffle<T>(arr: T[], seed: number) {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Draw a blueprint-weighted form of n questions from the mock bank (deterministic per seed). */
function weightedForm(n: number, seed: number, exclude: Set<string>) {
  const pool = MOCK_BANK.filter((q) => !exclude.has(q.id));
  // Largest-remainder apportionment: per-domain counts follow the blueprint and sum to exactly n.
  const exact = DOMAINS.map((d) => (d.weight / 100) * n);
  const want = exact.map(Math.floor);
  const byRemainder = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; want.reduce((s, x) => s + x, 0) < n; k++) want[byRemainder[k % byRemainder.length][1]]++;
  const out: Question[] = [];
  DOMAINS.forEach((d, i) => {
    out.push(...seededShuffle(pool.filter((q) => domainOf(q.objective) === d.id), seed + d.id).slice(0, want[i]));
  });
  if (out.length < n) {
    const have = new Set(out.map((q) => q.id));
    out.push(...seededShuffle(pool.filter((q) => !have.has(q.id)), seed).slice(0, n - out.length));
  }
  return seededShuffle(out, seed);
}

/** The real exam: 70 items (60 scored + 10 unscored, not identified) in 120 minutes. */
export const EXAM_ITEMS = 70;
export const EXAM_MINUTES = 120;
/** Minutes for n questions at the real exam's pace (about 103 seconds per item). */
export const paceMinutes = (n: number) => Math.round((n * EXAM_MINUTES) / EXAM_ITEMS);

/**
 * Architect forms. The real exam shows 4 of the 6 scenarios, 60 items in 120 minutes. Each scenario
 * has 30 bank questions: 22 that stand alone and two cases of 4 linked questions. A half is 11
 * stand-alone questions plus one whole case, so a case is never split. Every scenario appears in
 * two of the three forms, with a different half each time, so no question repeats across mocks.
 */
const ARCH_FORMS: Record<number, [scenario: number, half: 0 | 1][]> = {
  23: [[1, 0], [2, 0], [5, 0], [6, 0]],
  24: [[1, 1], [3, 0], [4, 0], [5, 1]],
  25: [[2, 1], [3, 1], [4, 1], [6, 1]],
};
function scenarioHalf(scenario: number, half: 0 | 1) {
  const all = MOCK_BANK.filter((q) => q.scenario === scenario);
  const alone = all.filter((q) => !q.case).filter((_, i) => i % 2 === half);
  const caseIds = [...new Set(all.flatMap((q) => (q.case ? [q.case] : [])))];
  const linked = all.filter((q) => q.case && caseIds.indexOf(q.case) % 2 === half);
  return [...alone, ...linked];
}
function archExamsForDay(day: number): ExamSpec[] {
  if (CHECKPOINT_BANK[day]) {
    const qs = [...CHECKPOINT_BANK[day]].sort((a, b) => (a.scenario ?? 0) - (b.scenario ?? 0));
    return [{ id: `checkpoint-${day}`, title: `Checkpoint · day ${day}`, minutes: qs.length * 2, questions: qs, context: "checkpoint" }];
  }
  if (day === 26 && OFFICIAL.length) {
    return [{ id: "mock-26", title: "Official sample questions", minutes: OFFICIAL.length * 2, questions: OFFICIAL, context: "mock" }];
  }
  const form = ARCH_FORMS[day];
  if (!form || MOCK_BANK.length === 0) return [];
  const blocks = form.map(([s, h]) => scenarioHalf(s, h));
  if (day === 23) return [{ id: "mock-23", title: "Full mock exam · 4 scenarios", minutes: 120, questions: blocks.flat(), context: "mock" }];
  return [
    { id: `mock-${day}a`, title: `Mock ${day - 22} · first half`, minutes: 60, questions: [...blocks[0], ...blocks[1]], context: "mock" },
    { id: `mock-${day}b`, title: `Mock ${day - 22} · second half`, minutes: 60, questions: [...blocks[2], ...blocks[3]], context: "mock" },
  ];
}

/** Day 18: one full form. Days 19 and 20: two halves each. Forms don't overlap. */
export function examsForDay(day: number): ExamSpec[] {
  if (isArch) return archExamsForDay(day);
  if (CHECKPOINT_BANK[day]) {
    return [{ id: `checkpoint-${day}`, title: `Checkpoint · day ${day}`, minutes: paceMinutes(CHECKPOINT_BANK[day].length), questions: CHECKPOINT_BANK[day], context: "checkpoint" }];
  }
  if (day < 18 || MOCK_BANK.length === 0) return [];
  const used = new Set<string>();
  const forms: ExamSpec[] = [];
  const full = weightedForm(EXAM_ITEMS, 18, used);
  full.forEach((q) => used.add(q.id));
  forms.push({ id: "mock-18", title: "Full mock exam", minutes: EXAM_MINUTES, questions: full, context: "mock" });
  for (const d of [19, 20]) {
    const form = weightedForm(EXAM_ITEMS, d, used);
    const half = EXAM_ITEMS / 2;
    form.forEach((q) => used.add(q.id));
    forms.push({ id: `mock-${d}a`, title: `Mock ${d - 17} · first half`, minutes: EXAM_MINUTES / 2, questions: form.slice(0, half), context: "mock" });
    forms.push({ id: `mock-${d}b`, title: `Mock ${d - 17} · second half`, minutes: EXAM_MINUTES / 2, questions: form.slice(half), context: "mock" });
  }
  return forms.filter((f) => f.id.startsWith(`mock-${day}`));
}
