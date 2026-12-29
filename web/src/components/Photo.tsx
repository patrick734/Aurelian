"use client";

import { useEffect, useRef, useState } from "react";
import { ipfs } from "@/lib/config";
import { Building } from "./Building";
import type { Property } from "@/lib/protocol";
export { STOCK } from "@/lib/photos";

/**
 * A property's own photo (from its on-chain imageURI) or, if it has none, line art of its kind.
 * Pass `stock` only for decorative use; it is labelled as illustrative.
 */
export function Photo({
  uri,
  stock,
  kind = "Commercial",
  alt,
  className = "",
  label = true,
}: {
  uri?: string;
  stock?: string;
  kind?: Property["kind"];
  alt: string;
  className?: string;
  label?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const src = uri ? ipfs(uri) : stock;
  useEffect(() => {
    // the image may have failed before React attached onError
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);
  if (!src || failed)
    return (
      <div className={`flex items-end justify-center overflow-hidden bg-[#111112] ${className}`}>
        <Building kind={kind} className="h-full w-full max-w-[320px]" />
      </div>
    );
  return (
    <div className={`relative overflow-hidden bg-[#111112] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt={alt} onError={() => setFailed(true)} className="h-full w-full object-cover" />
      {!uri && label && (
        <span className="absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-[0.65rem] tracking-[0.08em] text-soft backdrop-blur">Illustrative photo</span>
      )}
    </div>
  );
}
