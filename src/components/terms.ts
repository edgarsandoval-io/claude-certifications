/**
 * Glossary lookup + the "peek" store. A term in lesson text is clickable when its bold or code
 * span matches a glossary entry; clicking opens one small panel instead of sending you to a search
 * engine. Linking is opt-in per region (TermScope), so questions and exams never leak hints.
 */
import { createContext, useSyncExternalStore } from "react";
import type { ShapeId } from "../visuals/shapes";

export interface GlossaryEntry {
  term: string;
  aliases?: string[];
  def: string;
  example?: string;
  versus?: string;
  diagram?: ShapeId;
}
/** Every src/content/glossary*.ts file that exports GLOSSARY is merged in. */
const files = import.meta.glob<{ GLOSSARY: GlossaryEntry[] }>("../content/glossary*.ts", { eager: true });
export const GLOSSARY: GlossaryEntry[] = Object.values(files).flatMap((m) => m.GLOSSARY ?? []);

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[.:;,!?…]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

const index = new Map<string, GlossaryEntry>();
for (const e of GLOSSARY) {
  index.set(norm(e.term), e);
  for (const a of e.aliases ?? []) index.set(norm(a), e);
}

export function findTerm(text: string): GlossaryEntry | undefined {
  const k = norm(text);
  return index.get(k) ?? (k.endsWith("s") ? index.get(k.slice(0, -1)) : undefined);
}

/** True inside regions where terms should be clickable (lessons, lab briefs). */
export const TermScope = createContext(false);

/** `?peek=<term>` opens a term on load (handy for linking straight to a definition). */
const wanted = new URLSearchParams(window.location.search).get("peek");
let open: GlossaryEntry | null = (wanted && findTerm(wanted)) || null;
const listeners = new Set<() => void>();
export function peek(e: GlossaryEntry | null) {
  open = e;
  listeners.forEach((l) => l());
}
export function usePeek() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => open,
  );
}
