import { scenarioById } from "../content/arch/scenarios";
import { Inline } from "./Prose";

/** The scenario that frames an Architect-exam question. Open by default in exams, folded in review. */
export function ScenarioBox({ id, open = true, position }: { id: number; open?: boolean; position?: string }) {
  const s = scenarioById(id);
  if (!s) return null;
  return (
    <details className="scenario-box" open={open}>
      <summary>
        Scenario: {s.title}
        {position && <span className="muted">{position}</span>}
      </summary>
      <p>
        <Inline text={s.text} />
      </p>
    </details>
  );
}
