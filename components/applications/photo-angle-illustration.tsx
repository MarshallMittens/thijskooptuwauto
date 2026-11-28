import Image from "next/image";

const illustrations = [
  "/photo-angles/front-left.png",
  "/photo-angles/rear-right.png",
  "/photo-angles/interior.png",
  "/photo-angles/dashboard.png",
  "/photo-angles/instruments.png",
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

  return <svg viewBox="0 0 180 120" className="h-28 w-40 text-[#202b50]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path fill="white" d="M23 83V66l16-8 21-25h54l28 23 16 6v21H23Z" /><path d="m46 57 19-19h21v19ZM92 38h19l22 19H92ZM89 59v20M26 68h13M145 65h10M114 66h7" /><circle cx="52" cy="83" r="12" fill="white" /><circle cx="132" cy="83" r="12" fill="white" /><circle cx="52" cy="83" r="5" /><circle cx="132" cy="83" r="5" /><path d="m94 65-9 8 10 3-12 10M116 26l7-12M146 45l14-8M145 104l10 7" />
  </svg>;
}
