/**
 * Wireframe skyline for the landing hero: thin-line towers with window grids, drawn from a fixed
 * layout so it renders identically on server and client. Fades into the page at the bottom and left.
 */
type Tower = { x: number; w: number; h: number; floors: number; cols: number; crown?: "flat" | "step" | "spire"; tone?: "accent" };

const TOWERS: Tower[] = [
  { x: 40, w: 54, h: 150, floors: 12, cols: 3 },
  { x: 100, w: 40, h: 210, floors: 18, cols: 2, crown: "spire" },
  { x: 150, w: 62, h: 175, floors: 14, cols: 4 },
  { x: 222, w: 70, h: 300, floors: 26, cols: 4, crown: "step" },
  { x: 300, w: 96, h: 430, floors: 34, cols: 6, crown: "step", tone: "accent" },
  { x: 404, w: 78, h: 360, floors: 29, cols: 5 },
  { x: 490, w: 120, h: 520, floors: 40, cols: 7, crown: "step", tone: "accent" },
  { x: 618, w: 84, h: 400, floors: 31, cols: 5, crown: "spire" },
  { x: 710, w: 66, h: 260, floors: 20, cols: 4 },
];

const GROUND = 560;

function TowerLines({ t }: { t: Tower }) {
  const top = GROUND - t.h;
  const stroke = t.tone === "accent" ? "rgba(76,183,174,0.55)" : "rgba(236,231,220,0.22)";
  const fine = t.tone === "accent" ? "rgba(76,183,174,0.20)" : "rgba(236,231,220,0.09)";
  const floorH = t.h / t.floors;
  const colW = t.w / t.cols;
  return (
    <g>
      {Array.from({ length: t.floors - 1 }, (_, i) => (
        <line key={`f${i}`} x1={t.x} x2={t.x + t.w} y1={top + (i + 1) * floorH} y2={top + (i + 1) * floorH} stroke={fine} strokeWidth="0.7" />
      ))}
      {Array.from({ length: t.cols - 1 }, (_, i) => (
        <line key={`c${i}`} x1={t.x + (i + 1) * colW} x2={t.x + (i + 1) * colW} y1={top} y2={GROUND} stroke={fine} strokeWidth="0.7" />
      ))}
      <rect x={t.x} y={top} width={t.w} height={t.h} fill="none" stroke={stroke} strokeWidth="1" />
      {t.crown === "step" && (
        <>
          <rect x={t.x + t.w * 0.15} y={top - 16} width={t.w * 0.7} height={16} fill="none" stroke={stroke} strokeWidth="1" />
          <rect x={t.x + t.w * 0.32} y={top - 30} width={t.w * 0.36} height={14} fill="none" stroke={stroke} strokeWidth="1" />
        </>
      )}
      {t.crown === "spire" && <line x1={t.x + t.w / 2} x2={t.x + t.w / 2} y1={top} y2={top - 46} stroke={stroke} strokeWidth="1" />}
    </g>
  );
}

export function Skyline({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 600" className={className} preserveAspectRatio="xMaxYMax meet" aria-hidden>
      <defs>
        <linearGradient id="sky-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sky-fade-x" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.35" stopColor="white" />
        </linearGradient>
        <mask id="sky-mask">
          <rect width="800" height="600" fill="url(#sky-fade)" />
        </mask>
        <mask id="sky-mask-x">
          <rect width="800" height="600" fill="url(#sky-fade-x)" />
        </mask>
      </defs>
      <g mask="url(#sky-mask-x)">
        <g mask="url(#sky-mask)">
          {TOWERS.map((t, i) => (
            <TowerLines key={i} t={t} />
          ))}
          <line x1="0" x2="800" y1={GROUND} y2={GROUND} stroke="rgba(236,231,220,0.18)" />
        </g>
      </g>
    </svg>
  );
}
