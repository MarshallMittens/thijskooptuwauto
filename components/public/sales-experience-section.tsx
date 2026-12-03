"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { odometerDigits, odometerWheelDigits } from "@/lib/public/odometer";
import { BadgeCheck } from "lucide-react";
import { advanceSalesSnapshot, formatSalesSnapshotDate, initialSalesSnapshot, isSalesSnapshot } from "@/lib/public/sales-counter";

type CounterState = { snapshot: typeof initialSalesSnapshot; previous: number };

function Odometer({ value, previous, asOf }: { value: number; previous: number; asOf: string }) {
  const digits = odometerDigits(value);
  const oldDigits = odometerDigits(previous, digits.length).slice(-digits.length);
  return <div className="sales-odometer" style={{ marginTop: "1rem" }} data-testid="sales-odometer" role="img" aria-label={`${value.toLocaleString("nl-NL")} verkochte auto’s`} title={`Stand per ${formatSalesSnapshotDate(asOf)}`}>
    <div className="sales-odometer-display" aria-hidden="true" style={{ display: "flex", justifyContent: "center", alignItems: "stretch", gap: "clamp(4px, 1vw, 7px)", maxWidth: "26rem", margin: "0 auto", padding: 0, border: "none", background: "transparent", boxShadow: "none" }}>
      {digits.map((digit, index) => {
        const old = oldDigits[index] ?? "0";
        const sequence = odometerWheelDigits(old, digit);
        const unit = index === digits.length - 1;
        const faceStyle: CSSProperties = {
          display: "grid", placeItems: "center", width: "100%", height: "100%",
          color: unit ? "#111111" : "#ffffff",
          background: unit ? "#f4f4f4" : "#262626",
          fontFamily: "Arial, sans-serif", fontSize: "clamp(1.4rem, 6vw, 3.2rem)", fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: 1,
          textShadow: "none"
        };
        return <span key={digits.length - index} className={`sales-odometer-digit ${unit ? "sales-odometer-unit" : ""}`} style={{ position: "relative", flex: "1 1 0", maxWidth: "4rem", minWidth: 0, aspectRatio: "0.8", overflow: "hidden", border: "none", borderRadius: 6, isolation: "isolate", background: unit ? "#f4f4f4" : "#262626" }} data-testid="sales-odometer-digit" data-digit={digit} data-wheel={unit ? "white" : "black"}>
          <span className="sales-wheel-face" style={faceStyle}>{digit}</span>
          {sequence.length > 1 && <span key={`${old}-${digit}`} className="sales-wheel-drum" data-testid="sales-wheel-drum" style={{ position: "absolute", zIndex: 1, inset: 0, height: "100%", display: "block", visibility: "hidden", animation: "none" }} ref={(node) => {
            if (!node || typeof node.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            node.getAnimations().forEach(animation => animation.cancel());
            node.animate([{ transform: "translateY(0)", visibility: "visible" }, { transform: `translateY(${-100 * (sequence.length - 1)}%)`, visibility: "visible" }], { duration: Math.min(950, 340 + sequence.length * 60), easing: "cubic-bezier(.16,.66,.28,1)", fill: "forwards" });
          }}>
            {sequence.map((step, stepIndex) => <span className="sales-wheel-face" style={faceStyle} key={stepIndex}>{step}</span>)}
          </span>}
        </span>;
      })}
    </div>
  </div>;
}

export function SalesExperienceSection() {
  const [{ snapshot, previous }, setCounter] = useState<CounterState>({ snapshot: initialSalesSnapshot, previous: 0 });

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      setCounter(current => {
        const next = advanceSalesSnapshot(current.snapshot, Date.now());
        return next === current.snapshot ? current : { snapshot: next, previous: current.snapshot.total };
      });
      try {
        const response = await fetch("/api/public/sales-count", { signal: controller.signal });
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (!isSalesSnapshot(data) || controller.signal.aborted) return;
        setCounter(current => {
          if (data.asOf < current.snapshot.asOf) return current;
          if (data.total === current.snapshot.total && data.asOf === current.snapshot.asOf) return current;
          return { snapshot: data, previous: current.snapshot.total };
        });
      } catch {
        // Keep the last known real count; scheduled growth still advances above.
      }
    }
    void refresh();
    // A long-open page also refreshes on return to the tab.
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    const interval = window.setInterval(() => void refresh(), 15 * 60_000);
    return () => { controller.abort(); window.clearInterval(interval); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  return <section id="ervaring" aria-labelledby="ervaring-title" className="border-y border-slate-200 bg-white px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
    <div className="mx-auto grid max-w-[1240px] min-w-0 items-center gap-8 lg:grid-cols-[1fr_.85fr] lg:gap-16">
      <div>
        <p className="eyebrow flex items-center gap-2"><BadgeCheck className="size-5 shrink-0" aria-hidden="true" /> Ervaring die telt</p>
        <h2 id="ervaring-title" className="mt-4 max-w-3xl text-[clamp(2rem,4vw,3.8rem)] font-black leading-[1.03] tracking-[-0.055em]">Al 15 jaar een betrouwbaar adres voor uw auto.</h2>
        <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">Persoonlijk contact, duidelijke afspraken en een zorgvuldige afhandeling. Bij Thijskooptuwauto begeleiden we u van de eerste taxatie tot de mogelijke verkoop, geheel vrijblijvend.</p>
      </div>
      <div className="min-w-0 overflow-hidden rounded-[1.5rem] border border-[#272727] bg-[#111111] px-4 py-6 text-center text-white shadow-[0_8px_24px_rgba(7,19,39,.09)] sm:px-7 sm:py-8">
        <h3 className="text-xs font-bold uppercase tracking-[.16em] text-white/85 sm:text-sm">Auto’s verkocht</h3>
        <Odometer value={snapshot.total} previous={previous} asOf={snapshot.asOf} />
        <div aria-hidden="true" className="mx-auto mt-5 h-0.5 w-12 rounded-full bg-[#f7941e]" />
        <p className="mt-4 text-lg font-black leading-snug text-white sm:text-xl">Ben jij de volgende?</p>
      </div>
    </div>
  </section>;
}
