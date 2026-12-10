/** Day 10 · what a model release changes, sorted by how you find out. Static on purpose: it is a table. */
import "./release.css";

const KINDS = [
  {
    cls: "loud",
    name: "Breaks loudly",
    how: "The request fails with a 400.",
    items: [
      <><code>temperature: 0</code> or a prefill, Haiku 4.5 → Haiku 5.5</>,
      <>forced <code>tool_choice</code>, Opus 5 → Opus 5.5</>,
      <>thinking <code>disabled</code>, Opus 5 → Opus 5.5</>,
    ],
    caught: "one test request",
  },
  {
    cls: "numbers",
    name: "Shifts silently, in numbers",
    how: "No error. Cost, latency or limits move.",
    items: [
      <>default effort: <code>high</code> on Opus 5, <code>medium</code> on Opus 5.5</>,
      <>token counts: about 30% more, Haiku 4.5 → Haiku 5.5</>,
      <>rate limits: Opus 5.5 has its own pool</>,
    ],
    caught: "usage, countTokens, latency vs the baseline",
  },
  {
    cls: "behavior",
    name: "Shifts silently, in behavior",
    how: "No error. The output reads differently.",
    items: [
      <>length: shorter or longer replies</>,
      <>tone: warmer or more direct</>,
      <>how literally instructions are followed</>,
    ],
    caught: "the regression eval, candidate vs baseline",
  },
];

function ReleaseChanges() {
  return (
    <div className="rl">
      <p className="visual-title">What can change when you move to a newer model, <em>and what catches each kind.</em></p>
      <div className="rl-grid">
        {KINDS.map((k) => (
          <div key={k.cls} className={`rl-col ${k.cls}`}>
            <b className="rl-name">{k.name}</b>
            <span className="rl-how">{k.how}</span>
            <ul>
              {k.items.map((it, i) => (
                <li key={i}>{it}</li>
              ))}
            </ul>
            <div className="rl-caught">
              <span>Caught by</span>
              <b>{k.caught}</b>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const registry = {
  "release-changes": { C: ReleaseChanges, caption: "Errors announce themselves; the silent changes show up only when you measure the new model against the old one." },
};
