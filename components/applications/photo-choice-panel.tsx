import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { MAX_PHOTOS } from "@/lib/applications/schema";

export function PhotoChoicePanel({ count, children }: { count: number; children: ReactNode }) {
  return <div className="mt-4 rounded-2xl border border-[#bdcdef] bg-[#eaf0f8] p-3 text-[#102b91] sm:p-5">
    <p className="text-sm leading-6 sm:text-base">Maak de foto’s stap voor stap of kies ze uit je galerij. Je kunt beide combineren.</p>
    {children}
    <p className="mt-5 flex items-start gap-3 text-sm leading-5 sm:text-base sm:leading-6"><ShieldCheck className="mt-0.5 size-6 shrink-0" aria-hidden="true" /><span>Houd gezichten, documenten en huisnummers buiten beeld.</span></p>
    <p className="mt-4 border-t border-[#bdcdef] pt-3 text-sm leading-5 sm:text-base sm:leading-6"><strong className="block">Geselecteerd: {count} van {MAX_PHOTOS}.</strong><span>Na vernieuwen moet je foto’s opnieuw kiezen.</span></p>
  </div>;
}
