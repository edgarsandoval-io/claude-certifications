import { PLAN } from "../content/plan";
import { domainById } from "../content/blueprint";

/**
 * Twenty stepping stones across still water toward the far shore (the exam).
 * Each stone is a day: filled when its session is complete, ringed when it is today.
 * The small dot beneath a study stone is the day's domain color, so the path also reads as a map
 * of what you studied where.
 */
export function StonePath({ today, completed, onPick }: { today: number; completed: Set<number>; onPick: (day: number) => void }) {
  const W = 1000;
  const H = 210;
  const pts = PLAN.map((p, i) => {
    const t = i / (PLAN.length - 1);
    const x = 40 + t * 820;
    const y = 112 + Math.sin(t * Math.PI * 2.2 + 0.4) * 36;
    return { ...p, x, y };
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Your ${PLAN.length}-day path`} style={{ width: "100%", height: "auto", display: "block" }}>
      {/* still water */}
      {[60, 96, 132, 168, 196].map((y, i) => (
        <path
          key={y}
          d={`M0 ${y} C 160 ${y - 6}, 320 ${y + 6}, 480 ${y} S 800 ${y - 5}, ${W} ${y}`}
          fill="none"
          stroke="var(--water)"
          strokeWidth={i % 2 ? 1 : 1.6}
          opacity={0.9}
        />
      ))}

      {/* far shore: the exam */}
      <circle cx="930" cy="56" r="17" fill="var(--accent)" opacity="0.85" />
      <path d="M868 128 L908 82 L930 100 L956 70 L1000 118 L1000 140 L868 140 Z" fill="var(--ink)" opacity="0.1" />
      <path d="M886 140 L924 104 L946 120 L1000 92 L1000 150 L886 150 Z" fill="var(--ink)" opacity="0.16" />
      <text x="930" y="172" textAnchor="middle" fontSize="11" letterSpacing="2" fill="var(--muted)">EXAM</text>

      {pts.map((p) => {
        const done = completed.has(p.day);
        const isToday = p.day === today;
        const big = p.kind !== "study";
        const dense = PLAN.length > 22;
        const rx = dense ? (big ? 13 : 11) : big ? 19 : 15;
        const ry = dense ? (big ? 11 : 9) : big ? 13 : 11;
        const rot = ((p.day * 37) % 24) - 12;
        const hue = p.kind === "study" ? domainById(p.domains[0]).hue : undefined;
        return (
          <g key={p.day} onClick={() => onPick(p.day)} style={{ cursor: "pointer" }} role="button" aria-label={`Day ${p.day}: ${p.title}`}>
            <title>{`Day ${p.day} · ${p.title}`}</title>
            {isToday && (
              <>
                <ellipse cx={p.x} cy={p.y} rx={rx + 10} ry={ry + 8} fill="none" stroke="var(--accent)" strokeWidth="1" opacity="0.5">
                  <animate attributeName="rx" values={`${rx + 6};${rx + 16};${rx + 6}`} dur="4s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.6;0.1;0.6" dur="4s" repeatCount="indefinite" />
                </ellipse>
              </>
            )}
            <ellipse cx={p.x + 2} cy={p.y + 4} rx={rx} ry={ry * 0.8} fill="var(--ink)" opacity="0.08" />
            <ellipse
              cx={p.x}
              cy={p.y}
              rx={rx}
              ry={ry}
              transform={`rotate(${rot} ${p.x} ${p.y})`}
              fill={done ? "var(--ink-2)" : isToday ? "var(--accent-soft)" : "var(--surface)"}
              stroke={isToday ? "var(--accent)" : done ? "var(--ink-2)" : "var(--line-strong)"}
              strokeWidth={isToday ? 2 : 1.3}
            />
            {p.kind === "mock" && <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="10" fill={done ? "var(--bg)" : "var(--muted)"}>M</text>}
            {p.kind === "checkpoint" && <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="10" fill={done ? "var(--bg)" : "var(--muted)"}>✓</text>}
            <text x={p.x} y={p.y + ry + 17} textAnchor="middle" fontSize="11" fill={isToday ? "var(--accent-ink)" : "var(--muted)"} fontWeight={isToday ? 600 : 400}>
              {p.day}
            </text>
            {hue && <circle cx={p.x} cy={p.y - ry - 7} r="2.6" fill={hue} />}
          </g>
        );
      })}
    </svg>
  );
}
