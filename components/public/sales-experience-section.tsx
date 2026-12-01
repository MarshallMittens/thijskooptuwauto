"use client";

import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { formatSalesSnapshotDate, initialSalesSnapshot, isSalesSnapshot } from "@/lib/public/sales-counter";

type CounterState = { snapshot: typeof initialSalesSnapshot; previous: number };

function Odometer({ value, previous }: { value: number; previous: number }) {
  const digits = String(value).split("");
  const oldDigits = String(previous).padStart(digits.length, " ").split("");
  return <div className="sales-odometer" data-testid="sales-odometer" role="img" aria-label={`${value.toLocaleString("nl-NL")} verkochte auto’s`}>
    <div className="sales-odometer-display" aria-hidden="true">
      {digits.map((digit, index) => {
        const old = oldDigits[index] ?? " ";
        const changed = old !== digit;
        return <span key={index} className="sales-odometer-digit" data-testid="sales-odometer-digit" data-digit={digit}>
          <span className="sales-digit-face">{digit}</span>
          {changed && <span key={`${old}-${digit}`} className="sales-flip-layers">
            <span className="sales-digit-face sales-flip-old-top">{old}</span>
            <span className="sales-digit-face sales-flip-old-bottom">{old}</span>
            <span className="sales-digit-face sales-flip-new-bottom">{digit}</span>
          </span>}
        </span>;
      })}
    </div>
    <p className="sales-odometer-label" aria-hidden="true">Verkochte auto’s</p>
  </div>;
}

export function SalesExperienceSection() {
  const [{ snapshot, previous }, setCounter] = useState<CounterState>({ snapshot: initialSalesSnapshot, previous: initialSalesSnapshot.total });

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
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
        // Keep the explicitly dated last known count if the service is down.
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
      <div className="min-w-0 overflow-hidden rounded-[1.5rem] border border-[#272727] bg-[#111111] px-4 py-6 text-center text-white shadow-[0_18px_48px_rgba(7,19,39,.15)] sm:px-7 sm:py-8">
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[#f7941e]">Onze verkoopteller</p>
        <Odometer value={snapshot.total} previous={previous} />
        <p className="mt-4 text-xs leading-5 text-white/65">Stand per {formatSalesSnapshotDate(snapshot.asOf)} · wekelijks bijgewerkt op basis van afgeronde verkopen.</p>
      </div>
    </div>
  </section>;
}
