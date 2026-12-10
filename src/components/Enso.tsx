/**
 * The ensō — a brushed circle left slightly open. It fills as you complete the day's five blocks,
 * and closes only when the exit ticket is done. A single glance tells you where today stands.
 */
export function Enso({ done, total = 5, size = 132, label }: { done: number; total?: number; size?: number; label?: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, done / total);
  const arc = c * (0.06 + 0.9 * frac); // an ensō is never a perfect closed line until the end
  return (
    <svg width={size} height={size} viewBox="0 0 132 132" role="img" aria-label={label ?? `${done} of ${total} blocks complete`}>
      <defs>
        <filter id="brush" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
      </defs>
      <circle cx="66" cy="66" r={r} fill="none" stroke="var(--line)" strokeWidth="2" strokeDasharray="2 6" />
      <circle
        cx="66"
        cy="66"
        r={r}
        fill="none"
        stroke={frac >= 1 ? "var(--accent)" : "var(--ink)"}
        strokeWidth={frac >= 1 ? 9 : 7}
        strokeLinecap="round"
        strokeDasharray={`${arc} ${c}`}
        transform="rotate(-100 66 66)"
        filter="url(#brush)"
        style={{ transition: "stroke-dasharray 0.9s var(--ease), stroke 0.6s" }}
      />
      <text x="66" y="62" textAnchor="middle" fontFamily="var(--font-display)" fontSize="26" fill="var(--ink)">
        {done}/{total}
      </text>
      <text x="66" y="82" textAnchor="middle" fontSize="10" letterSpacing="1.5" fill="var(--muted)">
        {frac >= 1 ? "COMPLETE" : "BLOCKS"}
      </text>
    </svg>
  );
}
