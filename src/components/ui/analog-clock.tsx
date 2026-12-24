"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";

/* Gruvbox tones, pushed toward a night-street dashboard */
const c = {
  black: "#0b0b0b",
  bg0h: "#1d2021",
  bg1: "#3c3836",
  bg2: "#504945",
  bg3: "#665c54",
  fg: "#ebdbb2",
  fg2: "#d5c4a1",
  gray: "#928374",
  yellow: "#fabd2f",
  orange: "#fe8019",
  red: "#fb4934",
} as const;

/**
 * Tip: load a condensed italic face with next/font and expose it as
 * --clock-font, e.g. Barlow Condensed (800 italic) or Oswald.
 * Without it the clock falls back to Impact / Arial Narrow.
 */
const FONT =
  'var(--clock-font, "Barlow Condensed", Impact, "Arial Narrow", "Helvetica Neue", sans-serif)';

type NfsClockProps = {
  /** Rendered width/height in px */
  size?: number;
  /** Sweep the second hand continuously instead of ticking */
  smoothSeconds?: boolean;
  /** Show the LCD date readout under the hub */
  showDate?: boolean;
  /** Small caption on the dial */
  label?: string;
  className?: string;
};

/** Keeps an angle continuous across 359 -> 0 so hands never rewind. */
function createUnwrapper() {
  let prev: number | null = null;
  let turns = 0;
  return (deg: number) => {
    if (prev !== null && deg < prev - 180) turns += 360;
    prev = deg;
    return deg + turns;
  };
}

const polar = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: 100 + r * Math.sin(a), y: 100 - r * Math.cos(a) };
};

export default function AnalogClock({
  size = 340,
  smoothSeconds = false,
  showDate = true,
  label = "TIME ATTACK",
  className,
}: NfsClockProps) {
  const reduceMotion = useReducedMotion();
  const uid = useId().replace(/:/g, "");

  const hourTarget = useMotionValue(0);
  const minuteTarget = useMotionValue(0);
  const secondTarget = useMotionValue(0);

  // Loose spring so the needle snaps and bounces like a tach under load.
  const secondSpring = useSpring(secondTarget, {
    stiffness: 520,
    damping: 15,
    mass: 0.5,
  });
  const secondRotate =
    smoothSeconds || reduceMotion ? secondTarget : secondSpring;

  const unwrap = useRef({
    h: createUnwrapper(),
    m: createUnwrapper(),
    s: createUnwrapper(),
  });

  const [ariaTime, setAriaTime] = useState("");
  const [dateText, setDateText] = useState("");

  useAnimationFrame(() => {
    const now = new Date();
    const ms = now.getTime() - now.getTimezoneOffset() * 60_000;

    const secs = (ms / 1000) % 60;
    const mins = (ms / 60_000) % 60;
    const hours = (ms / 3_600_000) % 12;

    secondTarget.set(
      unwrap.current.s((smoothSeconds ? secs : Math.floor(secs)) * 6),
    );
    minuteTarget.set(unwrap.current.m(mins * 6));
    hourTarget.set(unwrap.current.h(hours * 30));
  });

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setAriaTime(
        now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      );
      setDateText(
        `${now
          .toLocaleDateString("en-US", { weekday: "short" })
          .toUpperCase()} ${now.getDate()}`,
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  const ids = {
    chrome: `${uid}-chrome`,
    hub: `${uid}-hub`,
    carbon: `${uid}-carbon`,
    backlight: `${uid}-backlight`,
    vignette: `${uid}-vignette`,
    glass: `${uid}-glass`,
    grain: `${uid}-grain`,
    dirt: `${uid}-dirt`,
    glow: `${uid}-glow`,
    needleGlow: `${uid}-needle-glow`,
    shadow: `${uid}-shadow`,
    clip: `${uid}-clip`,
  };

  const pivot = (
    <circle cx="100" cy="100" r="100" fill="none" pointerEvents="none" />
  );

  // Redline spans the last 10 minutes of the dial (300deg -> 360deg).
  const rs = polar(83, 300);
  const re = polar(83, 360);
  const redline = `M ${rs.x.toFixed(2)} ${rs.y.toFixed(2)} A 83 83 0 0 1 ${re.x.toFixed(2)} ${re.y.toFixed(2)}`;

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: c.black,
        boxShadow: `0 28px 50px -14px rgba(0,0,0,0.8), 0 0 46px -12px rgba(254,128,25,0.28), 0 0 0 1px ${c.bg0h}`,
      }}
    >
      <svg
        viewBox="0 0 200 200"
        width="100%"
        height="100%"
        role="img"
        aria-label={
          ariaTime ? `Analog clock showing ${ariaTime}` : "Analog clock"
        }
      >
        <defs>
          {/* brushed chrome */}
          <linearGradient id={ids.chrome} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c.fg2} />
            <stop offset="0.22" stopColor={c.bg2} />
            <stop offset="0.42" stopColor="#a89984" />
            <stop offset="0.62" stopColor={c.bg0h} />
            <stop offset="0.82" stopColor="#7c6f64" />
            <stop offset="1" stopColor={c.black} />
          </linearGradient>
          <radialGradient id={ids.hub} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor={c.fg2} />
            <stop offset="0.5" stopColor={c.bg3} />
            <stop offset="1" stopColor={c.black} />
          </radialGradient>

          {/* carbon fibre weave */}
          <pattern
            id={ids.carbon}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="5" height="5" fill="#101010" />
            <rect width="2.5" height="2.5" fill="#1d1d1d" />
            <rect x="2.5" y="2.5" width="2.5" height="2.5" fill="#1d1d1d" />
            <rect width="2.5" height="2.5" fill="#fff" opacity="0.03" />
          </pattern>

          {/* amber dashboard backlight from below */}
          <radialGradient id={ids.backlight} cx="50%" cy="100%" r="75%">
            <stop offset="0" stopColor={c.orange} stopOpacity="0.32" />
            <stop offset="0.55" stopColor={c.orange} stopOpacity="0.06" />
            <stop offset="1" stopColor={c.orange} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={ids.vignette} cx="50%" cy="50%" r="55%">
            <stop offset="0.6" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.7" />
          </radialGradient>
          <linearGradient id={ids.glass} x1="0.1" y1="0" x2="0.7" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.15" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          </linearGradient>

          {/* fine grain */}
          <filter id={ids.grain} x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          {/* grimy smudges */}
          <filter id={ids.dirt} x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.025 0.045"
              numOctaves="3"
              seed="7"
            />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.62  0 0 0 0 0.56  0 0 0 0 0.48  9 0 0 0 -4.6"
            />
          </filter>

          <filter id={ids.glow} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
          <filter
            id={ids.needleGlow}
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="2.6"
              floodColor={c.red}
              floodOpacity="0.95"
            />
          </filter>
          <filter id={ids.shadow} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="1.8"
              floodColor="#000"
              floodOpacity="0.7"
            />
          </filter>
          <clipPath id={ids.clip}>
            <circle cx="100" cy="100" r="88" />
          </clipPath>
        </defs>

        {/* Bezel: brushed chrome with a knurled edge */}
        <circle cx="100" cy="100" r="99" fill={`url(#${ids.chrome})`} />
        {Array.from({ length: 120 }, (_, i) => (
          <line
            key={i}
            x1="100"
            y1="2.2"
            x2="100"
            y2="5.4"
            stroke="#000"
            strokeOpacity="0.45"
            strokeWidth="0.9"
            transform={`rotate(${i * 3} 100 100)`}
          />
        ))}
        <circle
          cx="100"
          cy="100"
          r="99"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.14"
          strokeWidth="0.6"
        />
        <circle cx="100" cy="100" r="90.5" fill={c.black} />
        <circle
          cx="100"
          cy="100"
          r="90.5"
          fill="none"
          stroke={c.bg3}
          strokeOpacity="0.6"
          strokeWidth="0.7"
        />

        {/* Dial */}
        <circle cx="100" cy="100" r="88" fill={`url(#${ids.carbon})`} />
        <g clipPath={`url(#${ids.clip})`}>
          <rect width="200" height="200" fill={`url(#${ids.backlight})`} />
          <rect
            width="200"
            height="200"
            filter={`url(#${ids.dirt})`}
            opacity="0.16"
          />
          <rect
            width="200"
            height="200"
            filter={`url(#${ids.grain})`}
            opacity="0.2"
            style={{ mixBlendMode: "overlay" }}
          />
          {/* scratches */}
          <g stroke="#fff" strokeOpacity="0.1" strokeWidth="0.4" fill="none">
            <path d="M 38 128 L 80 98" />
            <path d="M 124 152 L 162 134" />
            <path d="M 58 152 L 74 146" />
            <path d="M 112 60 L 142 74" />
            <path d="M 150 112 L 160 108" />
          </g>
          <rect width="200" height="200" fill={`url(#${ids.vignette})`} />
        </g>

        {/* Redline */}
        <path
          d={redline}
          fill="none"
          stroke={c.red}
          strokeWidth="4"
          strokeLinecap="butt"
          filter={`url(#${ids.glow})`}
          opacity="0.85"
        />
        <path
          d={redline}
          fill="none"
          stroke={c.red}
          strokeWidth="2.2"
          strokeLinecap="butt"
        />

        {/* Ticks */}
        {Array.from({ length: 60 }, (_, i) => {
          const major = i % 5 === 0;
          const hot = i >= 50 || i === 0;
          return (
            <line
              key={i}
              x1="100"
              y1={major ? 21 : 22}
              x2="100"
              y2={major ? 31 : 26}
              stroke={hot ? c.red : major ? c.fg : c.bg3}
              strokeWidth={major ? 2.1 : 0.9}
              strokeLinecap="butt"
              transform={`rotate(${i * 6} 100 100)`}
            />
          );
        })}

        {/* Numerals */}
        {Array.from({ length: 12 }, (_, i) => {
          const n = i + 1;
          const p = polar(57, n * 30);
          const hot = n >= 10;
          return (
            <text
              key={n}
              x={p.x.toFixed(2)}
              y={p.y.toFixed(2)}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="17"
              fontWeight="800"
              fontStyle="italic"
              fill={hot ? c.red : c.fg}
              style={{ fontFamily: FONT }}
            >
              {n}
            </text>
          );
        })}

        {/* Caption */}
        <text
          x="100"
          y="79"
          textAnchor="middle"
          fontSize="5.6"
          fontWeight="700"
          fontStyle="italic"
          letterSpacing="1.6"
          fill={c.gray}
          style={{ fontFamily: FONT }}
        >
          {label}
        </text>

        {/* LCD date readout */}
        {showDate && (
          <g>
            <rect
              x="81"
              y="122"
              width="38"
              height="14"
              rx="2"
              fill="#070707"
              stroke={c.bg2}
              strokeWidth="0.8"
            />
            <text
              x="100"
              y="129.3"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="9"
              fontWeight="700"
              fontStyle="italic"
              letterSpacing="0.6"
              fill={c.orange}
              style={{ fontFamily: FONT }}
            >
              {dateText}
            </text>
          </g>
        )}

        {/* Hour hand */}
        <motion.g style={{ rotate: hourTarget }} filter={`url(#${ids.shadow})`}>
          {pivot}
          <polygon points="100,50 105,104 100,112 95,104" fill={c.fg} />
          <polygon points="100,60 101.8,98 98.2,98" fill={c.yellow} />
        </motion.g>

        {/* Minute hand */}
        <motion.g
          style={{ rotate: minuteTarget }}
          filter={`url(#${ids.shadow})`}
        >
          {pivot}
          <polygon points="100,22 103.6,104 100,112 96.4,104" fill={c.fg2} />
          <polygon points="100,34 101.1,98 98.9,98" fill={c.orange} />
        </motion.g>

        {/* Second hand: the tach needle */}
        <motion.g
          style={{ rotate: secondRotate }}
          filter={`url(#${ids.needleGlow})`}
        >
          {pivot}
          <polygon
            points="100,15 101.9,100 101.9,126 98.1,126 98.1,100"
            fill={c.red}
          />
          <rect x="98.1" y="116" width="3.8" height="10" fill={c.orange} />
        </motion.g>

        {/* Hub */}
        <circle cx="100" cy="100" r="8" fill={`url(#${ids.hub})`} />
        <circle
          cx="100"
          cy="100"
          r="8"
          fill="none"
          stroke="#000"
          strokeOpacity="0.6"
          strokeWidth="0.8"
        />
        <circle cx="100" cy="100" r="3.6" fill={c.black} />
        <circle cx="100" cy="100" r="1.5" fill={c.red} />

        {/* Glass reflection */}
        <path
          d="M 26 80 A 78 78 0 0 1 150 28 A 92 92 0 0 0 26 80 Z"
          fill={`url(#${ids.glass})`}
          pointerEvents="none"
        />
      </svg>
    </div>
  );
}
