import { Fragment, useContext, type ReactNode } from "react";
import { VISUALS } from "../visuals";
import { TermScope, findTerm, peek } from "./terms";

/** A bold or code span that has a glossary entry: click to peek at the definition. */
function Term({ raw, children }: { raw: string; children: ReactNode }) {
  const scoped = useContext(TermScope);
  const entry = scoped ? findTerm(raw) : undefined;
  if (!entry) return <>{children}</>;
  return (
    <span
      className="term"
      role="button"
      tabIndex={0}
      title="What is this?"
      onClick={(e) => {
        e.stopPropagation();
        peek(entry);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          peek(entry);
        }
      }}
    >
      <TermScope.Provider value={false}>{children}</TermScope.Provider>
    </span>
  );
}

/** Renders the content's light markup: **bold**, `code`, *emphasis*. Nothing else, on purpose. */
export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /(\*\*(?:[^*]|\*(?!\*))+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("**")) out.push(<Term key={k++} raw={tok.slice(2, -2)}><strong><Inline text={tok.slice(2, -2)} /></strong></Term>);
    else if (tok.startsWith("`")) out.push(<Term key={k++} raw={tok.slice(1, -1)}><code>{tok.slice(1, -1)}</code></Term>);
    else out.push(<em key={k++}><Inline text={tok.slice(1, -1)} /></em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out.map((n, i) => <Fragment key={i}>{n}</Fragment>)}</>;
}

export function Prose({ paragraphs, className = "prose" }: { paragraphs: string[]; className?: string }) {
  return (
    <div className={className}>
      {paragraphs.map((p, i) => {
        // "::visual <id>" places an interactive figure between paragraphs, where the text needs it.
        const V = p.startsWith("::visual ") ? VISUALS[p.slice(9).trim()] : undefined;
        if (V)
          return (
            <figure className="visual" key={i}>
              <V.C />
              <figcaption className="visual-caption">{V.caption}</figcaption>
            </figure>
          );
        return (
          <p key={i}>
            <Inline text={p} />
          </p>
        );
      })}
    </div>
  );
}

/**
 * Question stems may contain fenced code (```ts … ```) for trace / config / code excerpts,
 * and line breaks. Everything else uses the same light inline markup.
 */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/```[a-z]*\n?([\s\S]*?)```/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <pre key={i} className="code-excerpt">{part.replace(/\n$/, "")}</pre>
        ) : (
          part.split("\n").map((line, j, arr) => (
            <Fragment key={`${i}-${j}`}>
              <Inline text={line} />
              {j < arr.length - 1 && line !== "" && <br />}
            </Fragment>
          ))
        ),
      )}
    </>
  );
}
