"use client";

import Image from "next/image";
import { useState } from "react";

const illustrations = {
  mobile: { src: "/seasonal-piet-mobile.webp", width: 512, height: 482, sizes: "108px" },
  desktop: { src: "/seasonal-piet.webp", width: 640, height: 617, sizes: "160px" },
} as const;

export function SeasonalPiet({ variant }: { variant: keyof typeof illustrations }) {
  const [ready, setReady] = useState(false);
  const illustration = illustrations[variant];

  return (
    <span
      aria-hidden="true"
      data-ready={ready}
      className={`seasonal-piet seasonal-piet--${variant} ${variant === "mobile" ? "sm:hidden" : "hidden xl:block"}`}
    >
      <span className="seasonal-piet-body-mask">
        <Image
          {...illustration}
          alt=""
          draggable={false}
          loading="eager"
          onLoad={() => setReady(true)}
          className="seasonal-piet-art"
        />
      </span>
      <span className="seasonal-piet-grip-mask">
        <Image
          {...illustration}
          alt=""
          draggable={false}
          loading="eager"
          className="seasonal-piet-art seasonal-piet-hands"
        />
      </span>
    </span>
  );
}
