import type { Option, Question } from "./types";

/** The keyed option ids of a question, always as a sorted list. */
export const keyOf = (q: Question): Option["id"][] => (Array.isArray(q.correct) ? [...q.correct].sort() : [q.correct]);
/** How many options the item asks for (1 for ordinary items). */
export const selectCount = (q: Question) => keyOf(q).length;
export const isKeyed = (q: Question, id: string) => keyOf(q).includes(id as Option["id"]);
/** A stored answer is the picked ids joined in order, e.g. "B" or "AD". */
export const encode = (ids: string[]) => [...ids].sort().join("");
export const decode = (answer: string | undefined) => (answer ? answer.split("") : []);
/** All-or-nothing: exactly the keyed set, nothing more and nothing less. */
export const isCorrect = (q: Question, answer: string | undefined) => encode(decode(answer)) === keyOf(q).join("");
const WORDS = ["", "one", "two", "three", "four"];
export const selectLabel = (q: Question) => `Select ${WORDS[selectCount(q)] ?? selectCount(q)}`;
