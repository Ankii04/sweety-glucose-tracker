import React from "react";
import { slots } from "../glucose";
export function Trend({ rows, daily, label }) {
  const groups = Object.groupBy(rows, (r) => (daily ? r.slot : r.day));
  const points = Object.entries(groups).map(([key, items]) => ({
    name: daily
      ? ["Fasting", "Breakfast", "Lunch", "Dinner"][key]
      : key.slice(-2),
    title: daily ? slots[key] : key,
    value: items.reduce((sum, r) => sum + r.value, 0) / items.length,
    index: daily ? Number(key) : Number(key.slice(-2)) - 1,
  }));
  const max = Math.max(...points.map((p) => p.value)),
    min = Math.min(...points.map((p) => p.value));
  const step = Math.max(5, Math.ceil((max - min + 8) / 20) * 5);
  const base = Math.max(0, Math.floor((max + min) / 2) - 2 * step);
  const end = daily ? 3 : Math.max(1, points.at(-1).index);
  const x = (i) => 46 + (i * 460) / end;
  const y = (v) => 214 - ((v - base) * 46) / step;
  const path = points.map((p) => x(p.index) + "," + y(p.value)).join(" ");
  return (
    <section className="trend">
      <h2>{daily ? "Glucose by time slot" : "Daily average glucose"}</h2>
      <p>{label} · mg/dl</p>
      <svg
        viewBox="0 0 550 260"
        role="img"
        aria-label={points
          .map((p) => p.title + " " + p.value.toFixed(1))
          .join(", ")}
      >
        <defs>
          <linearGradient id="wash" x2="0" y2="1">
            <stop stopColor="#7164ed" stopOpacity=".24" />
            <stop offset="1" stopColor="#7164ed" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <text x="1" y={219 - i * 46}>
              {base + i * step}
            </text>
            <path
              d={"M40 " + (214 - i * 46) + "h480"}
              stroke="#e2e5f0"
              strokeDasharray="4 4"
            />
          </g>
        ))}
        <polygon
          fill="url(#wash)"
          points={
            x(points[0].index) +
            ",214 " +
            path +
            " " +
            x(points.at(-1).index) +
            ",214"
          }
        />
        <polyline
          fill="none"
          points={path}
          stroke="#6455dc"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {points.map((p) => (
          <g key={p.name}>
            <circle
              cx={x(p.index)}
              cy={y(p.value)}
              r={daily ? 6 : 4}
              fill="white"
              stroke="#6455dc"
              strokeWidth="3"
            >
              <title>
                {p.title} · {p.value.toFixed(1)} mg/dl
              </title>
            </circle>
            {daily && (
              <text x={x(p.index)} y={y(p.value) - 14} textAnchor="middle">
                {p.value}
              </text>
            )}
            {!daily && p.index % Math.ceil((end + 1) / 7) === 0 && (
              <text textAnchor="middle" x={x(p.index)} y="244">
                {p.name}
              </text>
            )}
          </g>
        ))}
        {daily &&
          ["Fasting", "Breakfast", "Lunch", "Dinner"].map((s, i) => (
            <text key={s} x={x(i)} y="244" textAnchor="middle">
              {s}
            </text>
          ))}
      </svg>
    </section>
  );
}
