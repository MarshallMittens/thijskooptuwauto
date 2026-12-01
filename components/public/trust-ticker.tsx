"use client";

import { ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { nextTrustSlide, TRUST_SLIDE_INTERVAL_MS } from "@/lib/public/trust-ticker";

export function TrustTicker({ items }: { items: ReactNode[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const hovered = useRef(false);
  const focused = useRef(false);
  const touchStart = useRef<number | null>(null);
  const didSwipe = useRef(false);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1279px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function stop() { if (timer !== undefined) window.clearInterval(timer); timer = undefined; }
    function sync() {
      stop();
      if (!mobile.matches || reduced.matches || paused || document.hidden || items.length < 2) return;
      timer = window.setInterval(() => {
        if (!hovered.current && !focused.current && touchStart.current === null) {
          setActive(index => nextTrustSlide(index, items.length));
        }
      }, TRUST_SLIDE_INTERVAL_MS);
    }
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
  }, [items.length, paused]);

  function move(direction = 1) {
    setActive(index => nextTrustSlide(index, items.length, direction));
  }

  return <div className="flex min-w-0 flex-1 items-center">
    <div
      data-testid="trust-ticker-viewport"
      data-active-slide={active}
      role="region"
      aria-label="Voordelen"
      className="trust-carousel min-w-0 flex-1 overflow-hidden text-xs font-bold xl:grid xl:grid-cols-4 xl:text-sm"
      onPointerEnter={event => { if (event.pointerType === "mouse") hovered.current = true; }}
      onPointerLeave={() => { hovered.current = false; touchStart.current = null; }}
      onFocusCapture={() => { focused.current = true; }}
      onBlurCapture={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) focused.current = false; }}
      onTouchStart={event => { touchStart.current = event.touches[0]?.clientX ?? null; didSwipe.current = false; }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={event => {
        const start = touchStart.current;
        touchStart.current = null;
        const end = event.changedTouches[0]?.clientX;
        if (start !== null && end !== undefined && Math.abs(end - start) >= 30 && window.matchMedia("(max-width: 1279px)").matches) {
          didSwipe.current = true;
          setPaused(true);
          move(end < start ? 1 : -1);
        }
      }}
      onClickCapture={event => { if (didSwipe.current) { event.preventDefault(); didSwipe.current = false; } }}
    >
      {items.map((item, index) => <div key={index} data-testid="trust-slide" data-active={index === active} className={`trust-carousel-slide min-w-0 items-center justify-center px-1 py-2 text-center xl:flex xl:border-l xl:border-white/15 xl:px-3 xl:first:border-l-0 ${index === active ? "flex trust-carousel-slide-active" : "hidden"}`}>{item}</div>)}
    </div>
    <div className="flex shrink-0 items-center xl:hidden">
      <button type="button" className="grid min-h-11 w-9 place-items-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#f7941e]" aria-label="Volgend voordeel" onClick={() => move()}>
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
      <button type="button" className="grid min-h-11 w-9 place-items-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#f7941e] motion-reduce:hidden" aria-label={paused ? "USP-beweging hervatten" : "USP-beweging pauzeren"} onClick={() => setPaused(current => !current)}>
        {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
      </button>
    </div>
  </div>;
}
