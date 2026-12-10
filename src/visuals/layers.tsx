/** Day 1 · the three layers every other day refers back to. Static on purpose: it is a map. */
import "./layers.css";
import { LAYERS, type LayerId } from "../content/layers";

export function LayerChip({ id }: { id: LayerId }) {
  return (
    <span className={`layer-chip l-${id}`} title={LAYERS[id].hint}>
      {LAYERS[id].name}
    </span>
  );
}

function LayerMap() {
  return (
    <div className="lm">
      <p className="visual-title">Three layers, each built on the one below. <em>The agent loop is a pattern — the question is who runs it.</em></p>
      <div className="lm-stack">
        <div className="lm-layer">
          <div className="lm-head">
            <span className="lm-n">3</span>
            <b>Who runs the loop</b>
            <span>pick one</span>
          </div>
          <div className="lm-runners">
            <div className="lm-runner you">
              <b>Your own code</b>
              <span>You write the loop yourself, on the Messages API.</span>
            </div>
            <div className="lm-runner">
              <b>Agent SDK</b>
              <span>The loop ready-made: <code>query()</code>. The same loop Claude Code uses.</span>
              <span className="lm-tags"><LayerChip id="agent-sdk" /><LayerChip id="claude-code" /></span>
            </div>
            <div className="lm-runner">
              <b>Managed Agents</b>
              <span>Anthropic runs the loop and the sandbox for you.</span>
            </div>
          </div>
        </div>
        <div className="lm-up">runs ↓</div>
        <div className="lm-layer">
          <div className="lm-head">
            <span className="lm-n">2</span>
            <b>The agent loop</b>
            <span>a pattern, not a product</span>
            <LayerChip id="general" />
          </div>
          <p className="lm-flow">
            call the model <i>→</i> it asks for a tool <i>→</i> run the tool <i>→</i> send the result back <i>→</i> repeat until it is done
          </p>
        </div>
        <div className="lm-up">each turn of the loop is one ↓</div>
        <div className="lm-layer">
          <div className="lm-head">
            <span className="lm-n">1</span>
            <b>Messages API</b>
            <span>the base</span>
            <LayerChip id="messages-api" />
          </div>
          <p className="lm-flow">One request, one response. No loop and no memory — it only tells you whether Claude finished or wants a tool.</p>
        </div>
      </div>
      <p className="lm-test">
        <b>To place any concept, ask:</b> does it travel in the HTTP request, or is it something the program sending the requests does? The first is Messages API; the second belongs to whoever runs the loop.
      </p>
    </div>
  );
}

export const registry = {
  "layer-map": { C: LayerMap, caption: "Each concept in this course carries one of these labels, so you always know which layer you are in." },
};
