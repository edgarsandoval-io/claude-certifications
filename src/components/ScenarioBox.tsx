import { caseById } from "../content/arch/cases";
import { scenarioById } from "../content/arch/scenarios";
import { Inline } from "./Prose";

/**
 * The scenario that frames an Architect-exam question, and the case when the question belongs to
 * one. Open by default in exams, folded in review.
 */
export function ScenarioBox({ id, open = true, position, caseId }: { id: number; open?: boolean; position?: string; caseId?: string }) {
  const s = scenarioById(id);
  if (!s) return null;
  const c = caseId ? caseById(caseId) : undefined;
  return (
    <>
      <details className="scenario-box" open={open}>
        <summary>
          Scenario: {s.title}
          {position && <span className="muted">{position}</span>}
        </summary>
        <p>
          <Inline text={s.text} />
        </p>
      </details>
      {c && (
        <details className="scenario-box case-box" open={open}>
          <summary>Case: {c.title}</summary>
          {c.text.map((para, i) => (
            <p key={i}>
              <Inline text={para} />
            </p>
          ))}
        </details>
      )}
    </>
  );
}
