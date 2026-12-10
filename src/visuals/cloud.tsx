/** Day 7 · the same model behind a different door: first-party Claude API vs cloud platforms. Static: it is a lookup table. */
import type { ReactNode } from "react";
import "./cloud.css";

type Mark = "yes" | "no" | "part";

const yes = (label = "Yes"): ReactNode => <Avail mark="yes" label={label} />;
const no = (): ReactNode => <Avail mark="no" label="No" />;
const part = (label: string): ReactNode => <Avail mark="part" label={label} />;

function Avail({ mark, label }: { mark: Mark; label: string }) {
  return (
    <span className={`pd-avail pd-${mark}`}>
      <i aria-hidden="true">{mark === "yes" ? "✓" : mark === "no" ? "✕" : "~"}</i>
      {label}
    </span>
  );
}

const COLUMNS: [string, string][] = [
  ["Claude API", "first-party"],
  ["Bedrock", "Amazon · cloud"],
  ["Vertex AI", "Google · cloud"],
  ["Foundry", "Microsoft · cloud"],
];

const ROWS: { label: string; hint: string; cells: ReactNode[] }[] = [
  {
    label: "Who lets you in",
    hint: "authentication",
    cells: ["Anthropic API key", "AWS credentials + IAM", "Google Cloud credentials + IAM", "Azure key or Entra ID token"],
  },
  {
    label: "Model name",
    hint: "the model field",
    cells: [
      <code>claude-opus-5-5</code>,
      <>
        <code>anthropic.</code>
        <code>claude-opus-5-5</code>
      </>,
      <>
        <code>claude-opus-5-5</code>
        <small>
          older: <code>…@date</code>
        </small>
      </>,
      "the name of your deployment",
    ],
  },
  { label: "Files API", hint: "file_id", cells: [yes(), no(), no(), part("Depends on hosting")] },
  { label: "Batches", hint: "Message Batches", cells: [yes(), no(), no(), no()] },
  { label: "Web search", hint: "a server tool", cells: [yes(), no(), part("Basic version"), part("Depends on hosting")] },
];

function PlatformDoors() {
  return (
    <div className="pd">
      <p className="visual-title">
        One model, four doors. <em>Each door has its own key, its own name for the model, and its own feature list.</em>
      </p>
      <div className="pd-table" role="table" aria-label="What differs between the Claude API and cloud platforms">
        <div className="pd-row pd-head" role="row">
          <span role="columnheader" />
          {COLUMNS.map(([name, who], i) => (
            <b role="columnheader" key={name} className={i === 0 ? "pd-first" : undefined}>
              {name}
              <small>{who}</small>
            </b>
          ))}
        </div>
        {ROWS.map((r) => (
          <div className="pd-row" role="row" key={r.label}>
            <span className="pd-label" role="rowheader">
              {r.label}
              <small>{r.hint}</small>
            </span>
            {r.cells.map((cell, i) => (
              <span role="cell" key={i} className={i === 0 ? "pd-cell pd-first" : "pd-cell"}>
                {cell}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="pd-rule">
        <b>The rule:</b> check features, and run evals and tests, on the platform you ship on.
      </p>
    </div>
  );
}

export const registry = {
  "platform-doors": {
    C: PlatformDoors,
    caption: "The model is the same everywhere; credentials, model names and available features belong to the platform.",
  },
};
