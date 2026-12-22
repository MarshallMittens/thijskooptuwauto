"use client";

import { FormEvent, useState } from "react";
import { ArrowRight } from "lucide-react";

import { Input } from "@/components/ui/input";
import { formatRegistration, normalizeRegistration } from "@/lib/applications/schema";
import { kentekenFont } from "@/lib/fonts";

export function LicensePlateStart() {
  const [registration, setRegistration] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeRegistration(registration);
    if (!/^[A-Z0-9]{6,8}$/.test(normalized)) { setError("Vul een volledig Nederlands kenteken in."); return; }
    // A new document must apply the destination’s camera Permissions-Policy.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/auto-aanmelden?kenteken=${encodeURIComponent(normalized)}&ophalen=1`);
  }

  return (
    <form onSubmit={submit} noValidate className={`${kentekenFont.variable} @container`}>
      <label htmlFor="license-plate" className="mb-2.5 block px-1 text-sm font-bold">Vul je kenteken in</label>
      <div className="flex flex-col gap-2 @min-[560px]:flex-row">
        <div className="flex h-[4.5rem] min-w-0 flex-1 items-stretch overflow-hidden rounded-[0.6rem] border-[3px] border-[#111111] bg-[#f9cf00] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)] focus-within:ring-4 focus-within:ring-orange-500/30">
          <span className="flex w-12 shrink-0 flex-col items-center justify-center gap-0.5 bg-[#003f8f] pb-1 text-white @min-[520px]:w-14" aria-hidden="true">
            <svg viewBox="0 0 32 32" className="size-7" focusable="false">
              <g fill="#ffdf00">
                <circle cx="16" cy="3.8" r="1.25" /><circle cx="22.1" cy="5.4" r="1.25" />
                <circle cx="26.6" cy="9.9" r="1.25" /><circle cx="28.2" cy="16" r="1.25" />
                <circle cx="26.6" cy="22.1" r="1.25" /><circle cx="22.1" cy="26.6" r="1.25" />
                <circle cx="16" cy="28.2" r="1.25" /><circle cx="9.9" cy="26.6" r="1.25" />
                <circle cx="5.4" cy="22.1" r="1.25" /><circle cx="3.8" cy="16" r="1.25" />
                <circle cx="5.4" cy="9.9" r="1.25" /><circle cx="9.9" cy="5.4" r="1.25" />
              </g>
            </svg>
            <span className="text-[0.8rem] font-black leading-none tracking-[-0.04em]">NL</span>
          </span>
          <Input id="license-plate" value={formatRegistration(registration)} onChange={(event) => { setRegistration(normalizeRegistration(event.target.value).slice(0, 6)); setError(""); }} placeholder="12-AB-34" maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="plate-message" aria-invalid={Boolean(error)} style={{ fontSize: "clamp(2rem, 7cqw, 3rem)" }} className="license-plate-text h-full min-w-0 rounded-none border-0 bg-transparent px-1 text-center uppercase text-[#080808] shadow-none placeholder:text-black/20 focus-visible:ring-0 @min-[560px]:px-3" />
        </div>
        <button type="submit" className="license-plate-submit group flex h-[4.5rem] w-full shrink-0 items-center justify-between gap-3 px-3 text-left text-sm font-bold @min-[560px]:w-auto">
          <span>Gratis mijn auto aanmelden</span>
          <span className="license-plate-submit-icon flex size-8 shrink-0 shrink-0 items-center justify-center" aria-hidden="true"><ArrowRight className="size-4" /></span>
        </button>
      </div>
      <p id="plate-message" className={`mt-2.5 px-1 text-sm ${error ? "font-semibold text-red-700" : "text-slate-500"}`} role={error ? "alert" : undefined}>{error || "We halen de voertuiggegevens voor je op."}</p>
    </form>
  );
}
