import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { MAX_PHOTOS } from "@/lib/applications/schema";
import { DAMAGE, photoAngle } from "@/lib/applications/photo-angles";

export function PhotoChoicePanel({ photos, children }: { photos: readonly File[]; children: ReactNode }) {
  const target = DAMAGE; // The guided sequence ends before the optional angle.
  const count = Math.min(target, photos.filter(photo => photoAngle(photo) !== DAMAGE).length);
  return <div className="mt-4 rounded-2xl border border-[#bdcdef] bg-[#eaf0f8] p-3 text-[#102b91] sm:p-5">
    {photos.length < MAX_PHOTOS && (
      <p className="text-sm leading-5 sm:text-base sm:leading-6">
        <strong className="mb-1 block">Hoe meer duidelijke foto’s je toevoegt, hoe groter de kans op een goed bod.</strong>
        Maak foto’s of kies ze uit je galerij. Je kunt beide combineren.
      </p>
    )}
    {children}
    <p className="mt-5 flex items-start gap-3 text-sm leading-5 sm:text-base sm:leading-6"><ShieldCheck className="mt-0.5 size-6 shrink-0" aria-hidden="true" /><span>Houd gezichten, documenten en huisnummers buiten beeld.</span></p>
    <p className="mt-4 border-t border-[#bdcdef] pt-3 text-sm leading-5 sm:text-base sm:leading-6"><strong className="block">Geselecteerd: {count} van {target}</strong><span>Na vernieuwen moet je foto’s opnieuw kiezen.</span></p>
  </div>;
}
