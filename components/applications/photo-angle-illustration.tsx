import Image from "next/image";
import { photoAngles } from "@/lib/applications/photo-angles";

export function PhotoAngleIllustration({ angle, compact = false }: { angle: number; compact?: boolean }) {
  const illustration = photoAngles[angle];
  if (!illustration) return null;
  return (
    <span className={compact ? "relative block h-full w-full overflow-hidden" : "relative block h-28 w-40 overflow-hidden"} aria-hidden="true">
      <Image
        src={`/photo-angles/${illustration.image}.png`}
        alt=""
        width={1254}
        height={1254}
        sizes={compact ? "112px" : "160px"}
        loading={compact ? "eager" : "lazy"}
        className={`pointer-events-none absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 object-contain ${compact ? "h-auto w-full" : "size-40"}`}
      />
    </span>
  );
}
