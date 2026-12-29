import type { Property } from "@/lib/protocol";

/** Line drawing used for a property until its own photos are published in its documents. */
export function Building({ kind, className = "" }: { kind: Property["kind"]; className?: string }) {
  const s = "rgba(76,183,174,0.8)";
  const f = "rgba(236,231,220,0.14)";
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden>
      {kind === "Industrial" ? (
        <g fill="none" stroke={s} strokeWidth="1">
          <path d="M14 66V38l18-10v10l18-10v10l18-10v38Z" />
          <path d="M76 66V24h10v42M96 66V46h12v20" />
          {[44, 52, 60].map((y) => (
            <line key={y} x1="18" x2="66" y1={y} y2={y} stroke={f} />
          ))}
        </g>
      ) : kind === "Residential" ? (
        <g fill="none" stroke={s} strokeWidth="1">
          <path d="M22 66V34l20-14 20 14v32Z" />
          <path d="M66 66V28h32v38" />
          {[36, 44, 52].map((y) => [70, 80, 90].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="5" height="5" stroke={f} />))}
          <rect x="36" y="48" width="12" height="18" stroke={f} />
        </g>
      ) : (
        <g fill="none" stroke={s} strokeWidth="1">
          <rect x="30" y="12" width="34" height="54" />
          <rect x="68" y="30" width="26" height="36" />
          {Array.from({ length: 9 }, (_, i) => (
            <line key={i} x1="30" x2="64" y1={18 + i * 5.6} y2={18 + i * 5.6} stroke={f} />
          ))}
          {[41, 52].map((x) => (
            <line key={x} x1={x} x2={x} y1="12" y2="66" stroke={f} />
          ))}
        </g>
      )}
      <line x1="6" x2="114" y1="66" y2="66" stroke="rgba(236,231,220,0.2)" />
    </svg>
  );
}
