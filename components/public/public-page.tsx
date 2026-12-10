import type { ReactNode } from "react";
import Image from "next/image";

import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";

type PublicPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  heroImage?: { src: string; alt: string };
};

export function PublicPage({ eyebrow, title, intro, children, heroImage }: PublicPageProps) {
  return (
    <div className="min-h-screen bg-[#f8f6f2] text-[#111111]">
      <SiteHeader />
      <main>
        <section className="border-b border-slate-200 bg-white">
          {heroImage && (
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 sm:aspect-[3/1]">
              <Image
                src={heroImage.src}
                alt={heroImage.alt}
                fill
                sizes="100vw"
                loading="eager"
                fetchPriority="high"
                className="object-cover object-[60%_50%]"
              />
            </div>
          )}
          <div className={heroImage ? "px-5 py-10 sm:px-8 sm:py-12 lg:px-10" : "px-5 pt-20 pb-12 sm:px-8 sm:pb-16 lg:px-10 lg:py-24"}>
            <div className="mx-auto max-w-[1000px]">
              <p className="eyebrow">{eyebrow}</p>
              <h1 className={heroImage ? "mt-4 max-w-4xl text-[clamp(2rem,5vw,4rem)] font-black leading-[1.02] tracking-[-0.055em] [overflow-wrap:anywhere]" : "mt-4 max-w-4xl text-[clamp(2rem,6vw,5rem)] font-black leading-[.95] tracking-[-0.055em] [overflow-wrap:anywhere] sm:text-[clamp(2.5rem,6vw,5rem)]"}>{title}</h1>
              <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">{intro}</p>
            </div>
          </div>
        </section>
        <section className="px-5 py-14 sm:px-8 lg:px-10 lg:py-20"><div className="mx-auto max-w-[1000px]">{children}</div></section>
      </main>
      <SiteFooter />
    </div>
  );
}
