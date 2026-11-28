import localFont from "next/font/local";
import { formatRegistration } from "@/lib/applications/schema";

const font = localFont({ src: "../../public/fonts/Kenteken.ttf", display: "swap", weight: "400" });

export function LicensePlate({ registration, size = "default" }: { registration: string; size?: "default" | "small" }) {
  return <span aria-label={`Kenteken ${formatRegistration(registration)}`} className={`inline-flex h-14 w-max shrink-0 items-stretch overflow-hidden whitespace-nowrap rounded-lg border-[3px] border-[#111111] bg-[#f9cf00] align-middle text-[#080808] ${size === "small" ? "[zoom:0.6]" : "[zoom:0.8]"}`}>
    <span aria-hidden="true" className="flex w-8 shrink-0 flex-col items-center justify-center bg-[#003f8f] text-white sm:w-10">
      <svg viewBox="0 0 32 32" className="size-6" focusable="false"><g fill="#ffdf00">{Array.from({ length: 12 }, (_, i) => { const angle = (i * 30 - 90) * Math.PI / 180; return <circle key={i} cx={16 + 12 * Math.cos(angle)} cy={16 + 12 * Math.sin(angle)} r="1.25" />; })}</g></svg>
      <span className="text-xs font-black leading-none">NL</span>
    </span>
    <span className={`${font.className} flex shrink-0 items-center whitespace-nowrap px-3 text-[clamp(1.5rem,8vw,2rem)] leading-none tracking-wide sm:px-4 sm:text-[2.25rem]`}>{formatRegistration(registration)}</span>
  </span>;
}
