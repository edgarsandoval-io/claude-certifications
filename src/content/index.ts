import type { DayContent, Flashcard, Question } from "./types";
import { isArch } from "./track";
/** Every file in ./days registers itself: a day appears in the app as soon as its file exists. */
const devDays = import.meta.glob("./days/day*.ts", { eager: true }) as Record<string, Record<string, DayContent>>;
const archDays = import.meta.glob("./arch/days/day*.ts", { eager: true }) as Record<string, Record<string, DayContent>>;
const dayModules = isArch ? archDays : devDays;
export const DAYS: Record<number, DayContent> = Object.fromEntries(
  Object.values(dayModules)
    .flatMap((m) => Object.values(m))
    .map((d) => [d.day, d]),
);

/** Lab sources are imported raw so the editor shows exactly what the CLI would run. */
const labSources = import.meta.glob("../../labs/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
export const labSource = (labId: string) => labSources[`../../labs/${labId}.ts`] ?? "// lab source not found";

export const allFlashcards = (): Flashcard[] => Object.values(DAYS).flatMap((d) => d.flashcards);
export const allQuestions = (): Question[] => Object.values(DAYS).flatMap((d) => [...d.reason, ...d.exit]);
export const questionById = (id: string) => allQuestions().find((q) => q.id === id);
export const flashcardById = (id: string) => allFlashcards().find((f) => f.id === id);
