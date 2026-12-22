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

const tilts = [-18, 9, -7, 15, -13, 4, 19, -10] as const;
const positions = [42, 57, 46, 61, 40, 54, 45, 45] as const;

function wireHeight(position: number) {
  return 16 + 8 * Math.sin(position * 0.9 - 0.8) + 3.5 * Math.sin(position * 2.35 + 0.3);
}

function wireSlope(position: number) {
  return 7.2 * Math.cos(position * 0.9 - 0.8) + 8.225 * Math.cos(position * 2.35 + 0.3);
}

function wireSegment(index: number, start: number, end: number) {
  const span = (end - start) / 3;
  const from = index + start / 100;
  const to = index + end / 100;
  return `C${(start + span).toFixed(2)} ${(wireHeight(from) + wireSlope(from) * span / 100).toFixed(2)} ${(end - span).toFixed(2)} ${(wireHeight(to) - wireSlope(to) * span / 100).toFixed(2)} ${end} ${wireHeight(to).toFixed(2)}`;
}

type LightStyle = CSSProperties & {
  "--light-hue": string;
  "--light-glow": string;
  "--light-delay": string;
  "--light-duration": string;
  "--light-tilt": string;
  "--light-x": string;
  "--light-y": string;
};

export function ChristmasLights() {
  return (
    <div data-header-decoration="" className={styles.string} aria-hidden="true">
      {Array.from({ length: 48 }, (_, index) => {
        const color = palette[index % palette.length];
        const position = positions[index % positions.length];
        const cable = `M0 ${wireHeight(index).toFixed(2)} ${wireSegment(index, 0, position)} ${wireSegment(index, position, 100)}`;
        const style: LightStyle = {
          "--light-hue": color.hue,
          "--light-glow": color.glow,
          "--light-delay": `${-((index * 1.17) % 5.4).toFixed(2)}s`,
          "--light-duration": `${(2.6 + (index % 5) * 0.35).toFixed(2)}s`,
          "--light-tilt": `${tilts[index % tilts.length]}deg`,
          "--light-x": `${position}%`,
          "--light-y": `${wireHeight(index + position / 100).toFixed(2)}px`,
        };

        return (
          <span key={index} className={styles.light} style={style}>
            <svg className={styles.wire} viewBox="0 0 100 32" preserveAspectRatio="none" focusable="false">
              <path d={cable} fill="none" stroke="#173c2b" strokeWidth="2.8" vectorEffect="non-scaling-stroke" />
              <path d={cable} fill="none" stroke="#77905d" strokeOpacity=".8" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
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
