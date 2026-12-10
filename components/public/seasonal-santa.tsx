"use client";

import Image from "next/image";
import { useState } from "react";

const illustrations = {
  mobile: { src: "/seasonal-santa-mobile.webp", width: 627, height: 627, sizes: "(min-width: 640px) 144px, 120px" },
  desktop: { src: "/seasonal-santa.webp", width: 596, height: 660, sizes: "160px" },
} as const;

export function SeasonalSanta({ variant }: { variant: keyof typeof illustrations }) {
  const [ready, setReady] = useState(false);
  const illustration = illustrations[variant];

  return (
    <span
      aria-hidden="true"
      data-ready={ready}
      className={`seasonal-santa seasonal-santa--${variant} ${variant === "mobile" ? "lg:hidden" : "hidden lg:block"}`}
    >
      <span className="seasonal-santa-body-mask">
        <Image
          {...illustration}
          alt=""
          draggable={false}
          loading="eager"
          onLoad={() => setReady(true)}
          className="seasonal-santa-art"
        />
      </span>
      <span className="seasonal-santa-grip-mask">
        <Image
          {...illustration}
          alt=""
          draggable={false}
          loading="eager"
          className="seasonal-santa-art seasonal-santa-hands"
        />
      </span>
    </span>
  );
}
