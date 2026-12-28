import { useState } from "react";
import { dailyScores, fit } from "./stats";
const colours = [
  "var(--green)",
  "var(--blue)",
  "var(--orange)",
  "var(--lilac)",
  "var(--pink)",
];
const known = [
  "Biology",
  "Physics",
  "Chemistry",
  "Mathematics",
  "Further Maths",
];
function colour(s: string, i: number) {
  const k = known.indexOf(s);
  return k < 0 ? "hsl(" + ((i * 137 + 186) % 360) + " 65% 55%)" : colours[k];
}
type Days = ReturnType<typeof dailyScores>;
export function Trend({ days }: { days: Days }) {
  const [hover, set] = useState<number | null>(null);
  const subjects = [
    ...new Set(days.flatMap((d) => [...d.subjects.keys()])),
  ].sort();
  const first = days[0].time,
    last = days[days.length - 1].time;
  const x = (day: number) =>
    last === first ? 420 : 48 + (744 * (day - first)) / (last - first);
  const y = (pct: number) => 196 - 1.8 * pct;
  const line = fit(days);
  const selection = days[hover ?? days.length - 1] ?? days[days.length - 1];
  const label = (time: number) =>
    new Date(time * 86400000).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: last - first > 300 ? "2-digit" : undefined,
      timeZone: "UTC",
    });
  const ticks = Math.min(5, last - first + 1);
  return (
    <article className="trend">
      <header>
        <h3>Average mark %</h3>
        <small>Daily marks earned ÷ marks available</small>
      </header>
      <div className="legend">
        {subjects.map((s, i) => (
          <span key={s}>
            <i style={{ background: colour(s, i) }} />
            {s}
          </span>
        ))}
        {line && (
          <span>
            <i className="dash" />
            Overall trend
          </span>
        )}
      </div>
      <svg
        viewBox="0 0 820 232"
        role="img"
        aria-label="Daily percentage by subject with overall linear trend"
        onPointerLeave={() => set(null)}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect(),
            pos = ((e.clientX - rect.left) * 820) / rect.width;
          let lo = 0,
            hi = days.length - 1;
          while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            if ((x(days[mid].time) + x(days[mid + 1].time)) / 2 < pos)
              lo = mid + 1;
            else hi = mid;
          }
          set(lo);
        }}
      >
        <defs>
          <clipPath id="plot">
            <rect x="46" y="15" width="750" height="182" />
          </clipPath>
        </defs>
        {[0, 25, 50, 75, 100].map((p) => (
          <g key={p}>
            <text x="38" y={y(p) + 4} textAnchor="end">
              {p}%
            </text>
            <line x1="48" x2="792" y1={y(p)} y2={y(p)} stroke="var(--line)" />
          </g>
        ))}
        {Array.from({ length: ticks }, (_, i) => {
          const t =
            first + Math.round(((last - first) * i) / Math.max(1, ticks - 1));
          return (
            <text
              key={t}
              x={x(t)}
              y="220"
              textAnchor={
                ticks === 1
                  ? "middle"
                  : i === 0
                    ? "start"
                    : i === ticks - 1
                      ? "end"
                      : "middle"
              }
            >
              {label(t)}
            </text>
          );
        })}
        {subjects.map((s, i) => {
          const points = days.flatMap((d) => {
            const row = d.subjects.get(s);
            return row
              ? [
                  {
                    x: x(d.time),
                    y: y((100 * row.earned) / row.possible),
                    day: d.day,
                  },
                ]
              : [];
          });
          return (
            <g key={s} stroke={colour(s, i)} fill={colour(s, i)}>
              <polyline
                fill="none"
                strokeLinejoin="round"
                strokeWidth="2.5"
                points={points.map((p) => p.x + "," + p.y).join(" ")}
              />
              {points.map((p) => (
                <circle
                  key={p.day}
                  cx={p.x}
                  cy={p.y}
                  r={p.day === selection.day ? 5 : points.length < 70 ? 3 : 1.5}
                />
              ))}
            </g>
          );
        })}
        {line && (
          <line
            className="fit"
            clipPath="url(#plot)"
            x1={x(first)}
            x2={x(last)}
            y1={y(line(first))}
            y2={y(line(last))}
            stroke="var(--text)"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
        )}
        {hover !== null && (
          <line
            x1={x(selection.time)}
            x2={x(selection.time)}
            y1="12"
            y2="196"
            stroke="var(--muted)"
            strokeDasharray="2 4"
          />
        )}
      </svg>
      <div className="legend readout">
        <b>{selection.day}</b>
        {subjects.map((s, i) => {
          const v = selection.subjects.get(s);
          return (
            v && (
              <span key={s}>
                <i style={{ background: colour(s, i) }} />
                {s} {Math.round((100 * v.earned) / v.possible)}% ({v.earned}/
                {v.possible})
              </span>
            )
          );
        })}
      </div>
      {!line && <small>Study on another day to see a trend line.</small>}
    </article>
  );
}
