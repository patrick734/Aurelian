/** Aurelian mark: a faceted "A" — an outer gable with an inner facet, like a roofline seen at an angle. */
export function Mark({ size = 38, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 44" fill="none" className={className} aria-hidden>
      <g stroke="var(--color-accent)" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
        <path d="M3 41 24 3l21 38Z" />
        <path d="M24 3 17 41M24 3l7 38" opacity="0.85" />
        <path d="M10.5 28.5h27" />
        <path d="M17 41 24 28.5 31 41" opacity="0.85" />
      </g>
    </svg>
  );
}

export function Logo({ sub = "Real estate. Tokenized.", size = 38 }: { sub?: string | null; size?: number }) {
  return (
    <span className="inline-flex items-center gap-3">
      <Mark size={size} />
      <span className="leading-none">
        <span className="brand block text-[1.5rem] text-accent">AURELIAN</span>
        {sub ? <span className="mt-1.5 block text-[0.58rem] tracking-[0.2em] text-soft uppercase">{sub}</span> : null}
      </span>
    </span>
  );
}
