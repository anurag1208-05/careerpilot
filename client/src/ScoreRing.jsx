import { useId } from "react";

// Circular gauge. value/max drawn as a gradient arc. Pass muted for "not scored".
export default function ScoreRing({ value, max = 100, size = 64, muted = false, label }) {
  const gid = useId();
  const stroke = Math.max(4, Math.round(size / 11));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = muted || value == null ? 0 : Math.max(0, Math.min(1, value / max));
  const offset = c * (1 - pct);

  return (
    <div
      className={muted ? "ring ring-muted" : "ring"}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label || (muted ? "Not scored" : `${value} out of ${max}`)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: "var(--cyan)" }} />
            <stop offset="100%" style={{ stopColor: "var(--violet)" }} />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        {!muted && (
          <circle
            className="ring-fill"
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            stroke={`url(#${gid})`}
            strokeDasharray={c}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ "--circ": c }}
          />
        )}
      </svg>
      <span className="ring-value" style={{ fontSize: Math.round(size * 0.32) }}>
        {muted ? "–" : value}
      </span>
    </div>
  );
}
