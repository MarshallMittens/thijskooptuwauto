import Image from "next/image";
import { photoAngles } from "@/lib/applications/photo-angles";
import artwork from "./photo-angles-golf-8.webp";

export function PhotoAngleIllustration({ angle, compact = false }: { angle: number; compact?: boolean }) {
  const illustration = photoAngles[angle];
  if (!illustration) return null;

  // One 3 × 2 sheet in photoAngles order, so the next view is ready as soon as the first one loads.
  const column = angle % 3;
  const row = Math.floor(angle / 3);
  return (
    <span
      className={`relative block aspect-[4/3] shrink-0 overflow-hidden ${compact ? "h-full" : "h-28"}`}
      style={angle >= 2 ? { clipPath: "inset(14% 7% 9% round 8px)" } : undefined}
      data-angle={illustration.image}
      aria-hidden="true"
    >
      <Image
        src={artwork}
        alt=""
        unoptimized
        loading={compact ? "eager" : "lazy"}
        className="pointer-events-none absolute h-[200%] w-[300%] max-w-none"
        style={{ left: `-${column * 100}%`, top: `-${row * 100}%` }}
      />
    </span>
  );
}
