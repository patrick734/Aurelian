"use client";

import { useEffect, useRef, useState } from "react";
import { STOCK } from "@/lib/photos";
import { Skyline } from "../Skyline";

/** Full-bleed city photo behind the hero (illustrative), with line art if the photo is missing. */
export function HeroPhoto() {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return <Skyline className="pointer-events-none absolute right-[-6%] bottom-0 h-[92%] w-[70%] max-w-[900px] opacity-90" />;
  return (
    <div className="pointer-events-none absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={STOCK.hero} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover object-center opacity-80" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/10" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />
    </div>
  );
}
