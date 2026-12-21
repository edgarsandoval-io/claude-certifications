import type { ExamCase } from "../types";

/** Every scenario bank can export `cases`: the longer situations that a run of its questions share. */
const modules = import.meta.glob("./banks/*.ts", { eager: true }) as Record<string, { cases?: Record<string, ExamCase> }>;
const CASES: Record<string, ExamCase> = Object.assign({}, ...Object.values(modules).map((m) => m.cases ?? {}));
export const caseById = (id: string): ExamCase | undefined => CASES[id];
