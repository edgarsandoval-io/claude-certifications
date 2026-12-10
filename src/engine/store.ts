/**
 * Progress store. One JSON document, persisted to data/progress.json through the local server
 * (and mirrored to localStorage as a fallback). Everything the engine knows about you is here.
 */
import { useSyncExternalStore } from "react";
import type { ObjectiveId, PrincipleId } from "../content/types";
import { ACTIVE } from "../content/track";

/** Each path keeps its own progress: data/progress.json (Developer) and data/progress-arch.json. */
const KEY = ACTIVE === "dev" ? "koan-progress" : `koan-progress-${ACTIVE}`;
const API = ACTIVE === "dev" ? "/api/progress" : `/api/progress?track=${ACTIVE}`;
/** A new path starts with the theme you already chose on the other one. */
function inheritedTheme(): Progress["theme"] {
  try {
    return JSON.parse(localStorage.getItem("koan-progress") ?? "{}").theme ?? "auto";
  } catch {
    return "auto";
  }
}

export type Confidence = "sure" | "unsure" | "guess";
export type AttemptContext = "reason" | "exit" | "recall" | "checkpoint" | "mock";
export type BlockId = "recall" | "learn" | "reason" | "lab" | "exit";

export interface CardState {
  box: number; // 0..5 — higher = longer interval
  due: string; // ISO date (YYYY-MM-DD)
  reviews: number;
  lapses: number;
}

export interface Attempt {
  qid: string;
  objective: ObjectiveId;
  correct: boolean;
  confidence: Confidence;
  principleOk?: boolean;
  context: AttemptContext;
  at: string; // ISO datetime
}

export interface RetryState {
  due: string;
  streak: number; // consecutive correct re-tests
  retired: boolean;
}

export interface ExamResult {
  id: string; // e.g. "checkpoint-9", "mock-18a"
  at: string;
  total: number;
  correct: number;
  byDomain: Record<number, { total: number; correct: number }>;
  seconds: number;
  answers: Record<string, string>;
}

export interface Progress {
  version: 1;
  startDate: string;
  /** Exam day (YYYY-MM-DD). undefined: not asked yet; null: the learner chose not to set one. */
  examDate?: string | null;
  /** The plan day that falls on startDate. 1 unless the plan was re-fitted mid-way. */
  planFromDay?: number;
  theme: "auto" | "light" | "dark";
  cards: Record<string, CardState>;
  attempts: Attempt[];
  retries: Record<string, RetryState>;
  days: Record<number, { blocks: Partial<Record<BlockId, string>>; predictions: Record<string, number> }>;
  exams: ExamResult[];
}

/** Today in local time (YYYY-MM-DD): a new learner's day 1 is the day they first open the path. */
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const fresh = (): Progress => ({
  version: 1,
  startDate: localToday(),
  theme: ACTIVE === "dev" ? "auto" : inheritedTheme(),
  cards: {},
  attempts: [],
  retries: {},
  days: {},
  exams: [],
});

let state: Progress = fresh();
let loaded = false;
/**
 * Explore mode: everything works, nothing is saved. It starts from a blank slate (your real
 * progress is untouched) and lasts until you exit it or close the tab.
 */
if (new URLSearchParams(window.location.search).has("explore")) sessionStorage.setItem("koan-preview", "1");
const preview = sessionStorage.getItem("koan-preview") === "1";
export const isPreview = () => preview;
export function setPreview(on: boolean) {
  if (on) sessionStorage.setItem("koan-preview", "1");
  else sessionStorage.removeItem("koan-preview");
  window.location.hash = "/";
  window.location.reload();
}
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  if (preview) return;
  localStorage.setItem(KEY, JSON.stringify(state));
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fetch(API, {
      method: "PUT",
      headers: { "content-type": "application/json", "x-koan": "1" },
      body: JSON.stringify(state),
    }).catch(() => {
      /* offline: localStorage still has it */
    });
  }, 400);
}

export async function loadProgress() {
  if (preview) {
    const local = localStorage.getItem(KEY);
    const theme = local ? (JSON.parse(local).theme ?? "auto") : "auto";
    state = { ...fresh(), theme };
    loaded = true;
    emit();
    return;
  }
  try {
    const res = await fetch(API);
    const server = (await res.json()) as Progress | null;
    if (server) state = { ...fresh(), ...server };
    else {
      const local = localStorage.getItem(KEY);
      if (local) state = { ...fresh(), ...JSON.parse(local) };
    }
  } catch {
    const local = localStorage.getItem(KEY);
    if (local) state = { ...fresh(), ...JSON.parse(local) };
  }
  loaded = true;
  emit();
}

/** Erase all saved progress (cards, attempts, re-tests, exams). Keeps start date and theme. */
export function resetProgress() {
  const { startDate, theme, examDate } = state;
  state = { ...fresh(), startDate, theme, examDate };
  persist();
  emit();
}

export function update(mutator: (draft: Progress) => void) {
  const draft = structuredClone(state);
  mutator(draft);
  state = draft;
  persist();
  emit();
}

export const getProgress = () => state;
export const isLoaded = () => loaded;

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export function dayState(p: Progress, day: number) {
  return p.days[day] ?? { blocks: {}, predictions: {} };
}

export function markBlock(day: number, block: BlockId) {
  update((d) => {
    d.days[day] ??= { blocks: {}, predictions: {} };
    d.days[day].blocks[block] ??= new Date().toISOString();
  });
}

export function recordPrediction(day: number, labId: string, choice: number) {
  update((d) => {
    d.days[day] ??= { blocks: {}, predictions: {} };
    d.days[day].predictions[labId] = choice;
  });
}

export type { PrincipleId };
