"use client";

import { useEffect, useId, useState } from "react";
import { motion } from "framer-motion";

interface AnalogClockProps {
  className?: string;
}

const ROMAN_NUMERALS = [
  "XII",
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
];

function getClockAngles(date: Date) {
  const milliseconds = date.getMilliseconds();
  const seconds = date.getSeconds() + milliseconds / 1000;
  const minutes = date.getMinutes() + seconds / 60;
  const hours = (date.getHours() % 12) + minutes / 60;

  return {
    hour: hours * 30,
    minute: minutes * 6,
    second: seconds * 6,
  };
}

export default function AnalogClock({ className = "" }: AnalogClockProps) {
  const [now, setNow] = useState<Date | null>(null);
  const id = useId().replace(/:/g, "");

  useEffect(() => {
    const update = () => setNow(new Date());

    update();

    const interval = window.setInterval(update, 50);

    return () => window.clearInterval(interval);
  }, []);

  const angles = now ? getClockAngles(now) : { hour: 0, minute: 0, second: 0 };

  const time = now
    ? new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(now)
    : "--:-- --";

  const date = now
    ? new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(now)
    : "Loading...";

  const rotateStyle = {
    transformBox: "view-box" as const,
    transformOrigin: "100px 100px",
  };

  return (
    <div
      className={`w-full max-w-90 rounded-3xl border border-[#b89a5a]/20 bg-[#11110f] p-5 text-[#e9dfc8] shadow-2xl shadow-black/30 ${className}`}
    >
      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#a89569]">
            Maison Horlogère
          </p>
          <h2 className="mt-1 text-sm font-semibold tracking-[0.18em] text-[#e9dfc8]">
            CLASSIQUE
          </h2>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-[#b89a5a]/20 px-3 py-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          <span className="text-[9px] uppercase tracking-widest text-[#a89569]">
            Live
          </span>
        </div>
      </div>

      {/* Watch face */}
      <div className="relative mx-auto aspect-square w-full max-w-75">
        <svg
          viewBox="0 0 200 200"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={
            now ? `Analog clock showing ${time}` : "Analog clock loading"
          }
        >
          <defs>
            <radialGradient id={`${id}-dial`} cx="40%" cy="30%">
              <stop offset="0%" stopColor="#30302b" />
              <stop offset="65%" stopColor="#1b1b18" />
              <stop offset="100%" stopColor="#10100e" />
            </radialGradient>

            <linearGradient
              id={`${id}-gold`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#f4e4b5" />
              <stop offset="45%" stopColor="#b89a5a" />
              <stop offset="100%" stopColor="#71572e" />
            </linearGradient>

            <linearGradient
              id={`${id}-steel`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#f4e8c9" />
              <stop offset="50%" stopColor="#b89a5a" />
              <stop offset="100%" stopColor="#78613b" />
            </linearGradient>

            <filter
              id={`${id}-shadow`}
              x="-50%"
              y="-50%"
              width="200%"
              height="200%"
            >
              <feGaussianBlur stdDeviation="1.5" />
            </filter>
          </defs>

          {/* Outer bezel */}
          <circle
            cx="100"
            cy="100"
            r="98"
            fill="#0b0b09"
            stroke="#705c35"
            strokeWidth="1"
          />

          <circle
            cx="100"
            cy="100"
            r="95"
            fill="none"
            stroke="#d6bd81"
            strokeOpacity=".65"
            strokeWidth=".8"
          />

          <circle
            cx="100"
            cy="100"
            r="91"
            fill="#171713"
            stroke="#5f4b2b"
            strokeWidth="1.5"
          />

          {/* Inner dial */}
          <circle
            cx="100"
            cy="100"
            r="87"
            fill={`url(#${id}-dial)`}
            stroke="#b89a5a"
            strokeOpacity=".25"
            strokeWidth=".7"
          />

          {/* Inner decorative rings */}
          <circle
            cx="100"
            cy="100"
            r="78"
            fill="none"
            stroke="#b89a5a"
            strokeOpacity=".12"
            strokeWidth=".5"
          />

          <circle
            cx="100"
            cy="100"
            r="73"
            fill="none"
            stroke="#b89a5a"
            strokeOpacity=".15"
            strokeWidth=".5"
            strokeDasharray="1 2"
          />

          {/* Minute track */}
          {Array.from({ length: 60 }).map((_, i) => {
            const angle = (i * 6 * Math.PI) / 180;
            const isHour = i % 5 === 0;

            const x1 = 100 + Math.sin(angle) * 82;
            const y1 = 100 - Math.cos(angle) * 82;
            const x2 = 100 + Math.sin(angle) * (isHour ? 75 : 79);
            const y2 = 100 - Math.cos(angle) * (isHour ? 75 : 79);

            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isHour ? "#d4b778" : "#8c7955"}
                strokeWidth={isHour ? 1.5 : 0.55}
                opacity={isHour ? 0.95 : 0.55}
                strokeLinecap="round"
              />
            );
          })}

          {/* Roman numerals */}
          {ROMAN_NUMERALS.map((numeral, i) => {
            const angle = (i * 30 * Math.PI) / 180;
            const x = 100 + Math.sin(angle) * 63;
            const y = 100 - Math.cos(angle) * 63;

            return (
              <text
                key={numeral}
                x={x}
                y={y}
                fill="#d8c59a"
                fontSize="8"
                fontFamily="Georgia, serif"
                fontWeight="500"
                textAnchor="middle"
                dominantBaseline="central"
                letterSpacing=".5"
              >
                {numeral}
              </text>
            );
          })}

          {/* Brand */}
          <text
            x="100"
            y="70"
            fill="#b89a5a"
            fontSize="5"
            textAnchor="middle"
            letterSpacing="2"
            fontFamily="Georgia, serif"
          >
            ATELIER
          </text>

          <text
            x="100"
            y="77"
            fill="#a89569"
            fontSize="3.5"
            textAnchor="middle"
            letterSpacing="1.3"
          >
            AUTOMATIC
          </text>

          {/* Center shadow */}
          <circle
            cx="100"
            cy="100"
            r="5"
            fill="#000"
            opacity=".5"
            filter={`url(#${id}-shadow)`}
          />

          {/* Hour hand */}
          <motion.g
            animate={{ rotate: angles.hour }}
            transition={{ duration: 0.05, ease: "linear" }}
            style={rotateStyle}
          >
            <path
              d="M100 104 L96.8 99 L98 53 Q100 48 102 53 L103.2 99 Z"
              fill={`url(#${id}-steel)`}
              stroke="#594728"
              strokeWidth=".6"
            />
            <path
              d="M100 96 L100 56"
              stroke="#fff1cf"
              strokeOpacity=".35"
              strokeWidth=".7"
            />
          </motion.g>

          {/* Minute hand */}
          <motion.g
            animate={{ rotate: angles.minute }}
            transition={{ duration: 0.05, ease: "linear" }}
            style={rotateStyle}
          >
            <path
              d="M100 105 L97.7 100 L99 31 Q100 28 101 31 L102.3 100 Z"
              fill={`url(#${id}-gold)`}
              stroke="#594728"
              strokeWidth=".5"
            />
            <path
              d="M100 96 L100 34"
              stroke="#fff0c9"
              strokeOpacity=".45"
              strokeWidth=".6"
            />
          </motion.g>

          {/* Second hand */}
          <motion.g
            animate={{ rotate: angles.second }}
            transition={{ duration: 0.05, ease: "linear" }}
            style={rotateStyle}
          >
            <line
              x1="100"
              y1="117"
              x2="100"
              y2="23"
              stroke="#bd8052"
              strokeWidth=".8"
              strokeLinecap="round"
            />

            <circle cx="100" cy="120" r="2.2" fill="#bd8052" />

            <circle cx="100" cy="25" r="2" fill="#bd8052" />
          </motion.g>

          {/* Center cap */}
          <circle
            cx="100"
            cy="100"
            r="4"
            fill={`url(#${id}-gold)`}
            stroke="#e6d3a4"
            strokeWidth=".7"
          />

          <circle cx="100" cy="100" r="1.3" fill="#f8edcf" />
        </svg>
      </div>

      {/* Digital time */}
      <div className="mt-4 text-center">
        <p className="font-mono text-2xl font-light tracking-[0.12em] text-[#e8d8b5]">
          {time}
        </p>

        <p className="mt-2 text-[10px] uppercase tracking-[0.25em] text-[#a89569]">
          {date}
        </p>
      </div>

      {/* Footer */}
      <div className="mt-5 flex items-center justify-between border-t border-[#b89a5a]/15 pt-4">
        <span className="text-[9px] uppercase tracking-[0.2em] text-[#82765e]">
          Precision Timekeeping
        </span>

        <span className="text-[9px] tracking-widest text-[#b89a5a]">
          SWISS DESIGN
        </span>
      </div>
    </div>
  );
}
