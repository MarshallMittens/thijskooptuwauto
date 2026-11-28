import Image from "next/image";

const illustrations = [
  "/photo-angles/front-left.png",
  "/photo-angles/rear-right.png",
  "/photo-angles/interior.png",
  "/photo-angles/dashboard.png",
  "/photo-angles/instruments.png",
  "/photo-angles/damage-close-up.png",
];

export function PhotoAngleIllustration({ angle }: { angle: number }) {
  const illustration = illustrations[angle];

  if (illustration) {
    return <span className="relative block h-28 w-40 overflow-hidden" aria-hidden="true">
      <Image
        src={illustration}
        alt=""
        width={1254}
        height={1254}
        sizes="160px"
        className="pointer-events-none absolute left-1/2 top-1/2 size-40 max-w-none -translate-x-1/2 -translate-y-1/2 object-contain"
      />
    </span>;
  }

  return null;
}
