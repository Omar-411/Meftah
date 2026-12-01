"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface CenteredScrollerProps {
  /** 0 = left edge of the content, 1 = right edge. */
  focus: number;
  className?: string;
  children: ReactNode;
}

/** Opens a horizontally scrollable strip already centred on the point that matters, since it would otherwise start at the far left. */
export function CenteredScroller({ focus, className, children }: CenteredScrollerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.scrollLeft = element.scrollWidth * focus - element.clientWidth / 2;
  }, [focus]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
