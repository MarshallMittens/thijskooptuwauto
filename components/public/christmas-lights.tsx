import type { CSSProperties } from "react";
import styles from "./christmas-lights.module.css";

const palette = [
  { hue: "315deg", glow: "#ff6057" },
  { hue: "0deg", glow: "#ffd064" },
  { hue: "80deg", glow: "#6ee995" },
  { hue: "175deg", glow: "#72bfff" },
  { hue: "265deg", glow: "#ff8bdf" },
  { hue: "120deg", glow: "#6ce5e0" },
] as const;

const tilts = [-8, 4, -4, 8, 0, 5] as const;

type LightStyle = CSSProperties & {
  "--light-hue": string;
  "--light-glow": string;
  "--light-delay": string;
  "--light-duration": string;
  "--light-tilt": string;
};

export function ChristmasLights() {
  return (
    <div className={styles.string} aria-hidden="true">
      {Array.from({ length: 48 }, (_, index) => {
        const color = palette[index % palette.length];
        const style: LightStyle = {
          "--light-hue": color.hue,
          "--light-glow": color.glow,
          "--light-delay": `${-((index * 1.37) % 6.4).toFixed(2)}s`,
          "--light-duration": `${5.6 + (index % 4) * 0.6}s`,
          "--light-tilt": `${tilts[index % tilts.length]}deg`,
        };

        return (
          <span key={index} className={styles.light} style={style}>
            <svg className={styles.wire} viewBox="0 0 100 12" preserveAspectRatio="none" focusable="false">
              <path d="M0 3Q50 12 100 3" fill="none" stroke="#183d2d" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
              <path d="M0 2.5Q50 11.5 100 2.5" fill="none" stroke="#57754a" strokeOpacity=".55" strokeWidth=".7" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className={styles.bulb}>
              <span className={styles.glow} />
              <span className={styles.art} />
            </span>
          </span>
        );
      })}
    </div>
  );
}
