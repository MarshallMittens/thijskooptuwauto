"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileMenu({ label, children, className, iconOnly = false }: { label: string; children: ReactNode; className?: string; iconOnly?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current !== pathname && ref.current) ref.current.open = false;
    previousPath.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const details = ref.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  return <details ref={ref} className={cn("group/mobile-menu relative shrink-0", className)} onKeyDown={event => {
    if (event.key === "Escape" && ref.current?.open) {
      ref.current.open = false;
      ref.current.querySelector("summary")?.focus();
      event.stopPropagation();
    }
  }} onClick={event => {
    if (event.target instanceof Element && event.target.closest("a") && ref.current) ref.current.open = false;
  }}>
    <summary aria-label={label} className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-current/25 px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f7941e] [&::-webkit-details-marker]:hidden">
      <Menu className="size-5 group-open/mobile-menu:hidden" aria-hidden="true" /><X className="hidden size-5 group-open/mobile-menu:block" aria-hidden="true" />
      <span className={iconOnly ? "sr-only" : ""}>Menu</span>
    </summary>
    <div className="absolute right-0 z-[70] mt-3 grid max-h-[calc(100dvh-10rem)] w-[min(22rem,calc(100vw-2rem))] gap-2 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-3 text-[#111111] shadow-2xl">
      {children}
    </div>
  </details>;
}
