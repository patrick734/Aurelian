"use client";

import { useId, useState } from "react";

/** Area line chart (valuation history). Points are [time, value]. */
export function LineChart({ points, format, height = 220 }: { points: [number, number][]; format: (v: number) => string; height?: number }) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 56, r: 16, t: 16, b: 28 };
  if (points.length < 2) return null;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const span = y1 - y0 || y1 * 0.02 || 1;
  y0 -= span * 0.15;
  y1 += span * 0.15;
  const sx = (x: number) => pad.l + ((x - x0) / (x1 - x0 || 1)) * (W - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - (y - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join("");
  const area = `${line}L${sx(x1)},${H - pad.b}L${sx(x0)},${H - pad.b}Z`;
  const ticks = [0, 0.5, 1].map((f) => y0 + (y1 - y0) * f);
  const h = hover === null ? null : points[hover];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      onMouseLeave={() => setHover(null)}
      onMouseMove={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * W;
        let best = 0;
        points.forEach((p, i) => Math.abs(sx(p[0]) - x) < Math.abs(sx(points[best][0]) - x) && (best = i));
        setHover(best);
      }}
    >
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.32" />
          <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="#26262b" strokeDasharray="2 4" />
          <text x={pad.l - 8} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="#85827b">
            {format(t)}
          </text>
        </g>
      ))}
      <path d={area} fill={`url(#a${id})`} />
      <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" />
      {[x0, x1].map((x, i) => (
        <text key={i} x={sx(x)} y={H - 8} textAnchor={i ? "end" : "start"} fontSize="11" fill="#85827b">
          {new Date(x * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
        </text>
      ))}
      {h && (
        <g>
          <line x1={sx(h[0])} x2={sx(h[0])} y1={pad.t} y2={H - pad.b} stroke="#34343a" />
          <circle cx={sx(h[0])} cy={sy(h[1])} r="4.5" fill="#0b0b0c" stroke="var(--color-accent-2)" strokeWidth="2" />
          <g transform={`translate(${Math.min(sx(h[0]) + 10, W - 130)},${Math.max(sy(h[1]) - 44, 4)})`}>
            <rect width="120" height="38" rx="6" fill="#16161a" stroke="#34343a" />
            <text x="10" y="16" fontSize="12" fill="#ece7dc" fontWeight="600">
              {format(h[1])}
            </text>
            <text x="10" y="30" fontSize="10.5" fill="#85827b">
              {new Date(h[0] * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}

/** Vertical bars with value labels (rent paid per period). */
export function Bars({ bars, format, height = 220 }: { bars: { label: string; value: number }[]; format: (v: number) => string; height?: number }) {
  const W = 640;
  const H = height;
  const pad = { l: 8, r: 8, t: 26, b: 26 };
  const max = Math.max(...bars.map((b) => b.value), 1);
  const slot = (W - pad.l - pad.r) / Math.max(bars.length, 1);
  const bw = Math.min(56, slot * 0.6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <linearGradient id="bar-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-accent-2)" />
          <stop offset="1" stopColor="var(--color-accent-3)" />
        </linearGradient>
      </defs>
      {bars.map((b, i) => {
        const h = (b.value / max) * (H - pad.t - pad.b);
        const x = pad.l + slot * i + (slot - bw) / 2;
        const y = H - pad.b - h;
        return (
          <g key={i}>
            <rect x={x} y={y} width={bw} height={h} rx="3" fill="url(#bar-g)" opacity="0.92" />
            <text x={x + bw / 2} y={y - 7} textAnchor="middle" fontSize="11" fill="#ece7dc">
              {format(b.value)}
            </text>
            <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#85827b">
              {b.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const DONUT = ["var(--color-accent)", "var(--color-accent-2)", "var(--color-accent-3)", "#55534f"];

/** Ring chart (allocation by property type). */
export function Donut({ parts, center, sub }: { parts: { label: string; share: number }[]; center: string; sub: string }) {
  const R = 64;
  const C = 2 * Math.PI * R;
  let off = 0;
  return (
    <svg viewBox="0 0 180 180" className="h-44 w-44 shrink-0">
      <circle cx="90" cy="90" r={R} fill="none" stroke="#1d1d21" strokeWidth="22" />
      {parts.map((p, i) => {
        const len = p.share * C;
        const el = (
          <circle
            key={p.label}
            cx="90"
            cy="90"
            r={R}
            fill="none"
            stroke={DONUT[i % DONUT.length]}
            strokeWidth="22"
            strokeDasharray={`${Math.max(len - 2, 0)} ${C}`}
            strokeDashoffset={-off}
            transform="rotate(-90 90 90)"
          />
        );
        off += len;
        return el;
      })}
      <text x="90" y="88" textAnchor="middle" fontSize="22" fill="#ece7dc" style={{ fontFamily: "var(--font-serif)" }}>
        {center}
      </text>
      <text x="90" y="108" textAnchor="middle" fontSize="10.5" fill="#85827b">
        {sub}
      </text>
    </svg>
  );
}

export const donutColor = (i: number) => DONUT[i % DONUT.length];

/** Thin progress bar (occupancy). */
export function Meter({ value }: { value: number }) {
  return (
    <span className="inline-block h-1.5 w-20 overflow-hidden rounded-full bg-edge align-middle">
      <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </span>
  );
}

/** Small trend line for KPI cards, from real on-chain points only. */
export function Sparkline({ values, className = "h-10 w-full" }: { values: number[]; className?: string }) {
  const id = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const W = 160, H = 40;
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || hi * 0.02 || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 3 - ((v - lo) / span) * (H - 8)] as const);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={`sp${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${W},${H}L0,${H}Z`} fill={`url(#sp${id})`} />
      <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
