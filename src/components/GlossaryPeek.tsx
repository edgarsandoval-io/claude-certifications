import { useEffect, useRef } from "react";
import { ShapeDiagram, ShapeLegend } from "../visuals/shapes";
import { Inline } from "./Prose";
import { peek, usePeek } from "./terms";

/** The one glossary panel. Opens beside your reading, closes with Esc or a click outside. */
export function GlossaryPeek() {
  const e = usePeek();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!e) return;
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && peek(null);
    const onDown = (ev: MouseEvent) => {
      const t = ev.target as HTMLElement;
      if (ref.current?.contains(t) || t.closest(".term")) return;
      peek(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [e]);
  if (!e) return null;
  return (
    <aside className="peek" ref={ref} role="dialog" aria-label={`Glossary: ${e.term}`} key={e.term}>
      <div className="spread">
        <span className="eyebrow">Glossary</span>
        <button className="peek-close" onClick={() => peek(null)} aria-label="Close">×</button>
      </div>
      <h3>{e.term}</h3>
      <p className="peek-def"><Inline text={e.def} /></p>
      {e.diagram && (
        <div className="peek-diagram">
          <ShapeDiagram id={e.diagram} />
          <ShapeLegend />
        </div>
      )}
      {e.example && (
        <p className="peek-row"><span>Example</span><Inline text={e.example} /></p>
      )}
      {e.versus && (
        <p className="peek-row"><span>Don't confuse</span><Inline text={e.versus} /></p>
      )}
    </aside>
  );
}
