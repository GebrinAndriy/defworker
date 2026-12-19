"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { liquidGlass, type LiquidGlassOptions } from "@/lib/glass/liquid-glass";

export function GlassPanel({ className, options, children }: { className: string; options?: Partial<LiquidGlassOptions>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    return liquidGlass(ref.current, options);
  }, [options]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
