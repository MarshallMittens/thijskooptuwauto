"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { nextTrustTickerPosition, TICKER_STEP_MS } from "@/lib/public/trust-ticker";

export function TrustTicker({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const hovered = useRef(false);
  const focused = useRef(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1279px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    let heldAtEnd = 0;
    const stop = () => { if (timer !== undefined) window.clearInterval(timer); timer = undefined; };
    const sync = () => {
      stop();
      heldAtEnd = 0;
      const element = viewport.current;
      if (!element) return;
      if (!mobile.matches) { element.scrollLeft = 0; return; }
      if (paused || reduced.matches || document.hidden) return;
      timer = window.setInterval(() => {
        if (hovered.current || focused.current || !viewport.current) return;
        const el = viewport.current;
        const next = nextTrustTickerPosition(el.scrollLeft, el.scrollWidth - el.clientWidth, heldAtEnd);
        heldAtEnd = next.heldAtEnd;
        if (next.position !== el.scrollLeft) el.scrollLeft = next.position;
      }, TICKER_STEP_MS);
    };
    sync();
    mobile.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      stop();
      mobile.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused]);

  return <div className="flex min-w-0 flex-1 items-center gap-1">
    <div ref={viewport} data-testid="trust-ticker-viewport" className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:overflow-visible" role="region" aria-label="Voordelen" tabIndex={0}
      onPointerEnter={event => { if (event.pointerType === "mouse") hovered.current = true; }}
      onPointerLeave={() => { hovered.current = false; }}
      onPointerDown={event => { if (event.pointerType !== "mouse") setPaused(true); }}
      onWheel={event => { if (Math.abs(event.deltaX) > 0 || event.shiftKey) setPaused(true); }}
      onFocusCapture={() => { focused.current = true; }}
      onBlurCapture={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) focused.current = false; }}
    >{children}</div>
    <button type="button" className="grid size-11 shrink-0 place-items-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#f7941e] motion-reduce:hidden xl:hidden" aria-label={paused ? "USP-beweging hervatten" : "USP-beweging pauzeren"} onClick={() => setPaused(current => !current)}>
      {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
    </button>
  </div>;
}
