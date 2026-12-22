/**
 * Content model. Every piece of study material is typed and tagged to an exam objective,
 * so the engine can measure mastery per objective (what the score report measures per domain).
 */

export type DomainId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Blueprint skill ids, e.g. "1.2" = Domain 1, second skill (Agent SDK Construction and Hooks). */
export type ObjectiveId = string;

export type PrincipleId =
  | "deterministic"
  | "origin-layer"
  | "cause-not-symptom"
  | "detect-dont-hide"
  | "least-surface"
  | "simplest-architecture"
  | "measure-first"
  | "preserve-behavior"
  | "data-not-commands"
  | "isolate-context"
  | "match-error-class"
  | "ground-or-abstain";

/** The recurring wrong-answer shapes on scenario exams. Naming them is how you learn to spot them. */
export type DistractorKind =
  | "rarer-not-fixed" // reduces how often it happens, doesn't fix or detect it
  | "ask-nicely" // a prompt instruction where enforcement is required
  | "wider-surface" // adds tools / permissions / scope to make the symptom go away
  | "wrong-layer" // fixes a different layer than the one that failed
  | "changes-behavior" // optimizes cost/latency by changing what the model sees/does
  | "wrong-error-class" // retries the deterministic, or gives up on the transient
  | "overbuilt" // more machinery than the requirement needs
  | "underbuilt" // too little machinery to meet the requirement
  | "plausible-myth"; // sounds right, is factually wrong about the platform

/** Light markup used in all prose: **bold**, `code`, and *emphasis*. Paragraphs are array items. */
export type Prose = string[];

export interface Concept {
  id: string;
  objective: ObjectiveId;
  /** Which layer(s) this concept belongs to — see content/layers.ts. */
  layers: import("./layers").LayerId[];
  title: string;
  /** One sentence. The thing to remember if you remember nothing else. */
  keyIdea: string;
  body: Prose;
  /** Id of an interactive visual in src/visuals (optional: only when a picture teaches better). */
  visual?: string;
  /** "On the exam" tell: how this concept shows up in a scenario. */
  examLens?: string;
}

export interface Flashcard {
  id: string;
  objective: ObjectiveId;
  kind: "term" | "contrast" | "fact" | "principle";
  front: string;
  back: string;
}

export interface Option {
  id: "A" | "B" | "C" | "D" | "E";
  text: string;
  /** Why this option is right, or exactly why it fails. */
  why: string;
  /** For wrong options: which distractor archetype it is. */
  trap?: DistractorKind;
}

export interface Question {
  id: string;
  objective: ObjectiveId;
  stem: string;
  options: Option[];
  /**
   * The key. One id for a single-answer item. An array for a multiple-response item
   * ("Select TWO"): those items have five options and are scored all-or-nothing, like the real exam.
   * Developer path only: guide v1.2 of the Architect exam has single-answer items only.
   */
  correct: Option["id"] | Option["id"][];
  principle: PrincipleId;
  /** Architect path only: which of the six exam scenarios frames this item (see arch/scenarios.ts). */
  scenario?: number;
  /**
   * Architect path only: id of a case in the scenario's bank file (its `cases` export). A case is a
   * longer situation that several consecutive questions share, as on the real exam.
   */
  case?: string;
  /** The one-line takeaway shown after answering. */
  lesson: string;
}

/** A longer situation shared by a run of questions inside one scenario. */
export interface ExamCase {
  title: string;
  text: Prose;
}

export interface Lab {
  id: string; // also the file name in /labs (without .ts)
  objective: ObjectiveId;
  title: string;
  brief: Prose;
  /** Commit to a prediction before running — that is where the learning happens. */
  predict: { question: string; options: string[]; answer: number; explain: string };
  /** What to look for in the output, and what to try changing next. */
  observe: Prose;
  tryNext: string[];
  usesApi: boolean;
  estCost: string;
}

export interface DayContent {
  day: number;
  concepts: Concept[];
  flashcards: Flashcard[];
  reason: Question[];
  lab?: Lab;
  exit: Question[];
}

export interface DayPlan {
  day: number;
  kind: "study" | "checkpoint" | "mock" | "rest";
  title: string;
  domains: DomainId[];
  objectives: ObjectiveId[];
  focus: string;
}
