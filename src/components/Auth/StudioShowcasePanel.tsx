import React from 'react';

interface StudioShowcasePanelProps {
  compact?: boolean;
}

const WAVE_BARS = [
  12, 22, 34, 18, 46, 72, 54, 88, 66, 96, 58, 82, 42, 68, 34, 52, 24, 36, 16,
];

/**
 * Futuristic iridescent pastel liquid orb & rose-to-sky waveform inspired by Morfy Studio.
 * Pure CSS/SVG (60fps, zero image bloat, CSP-safe).
 */
export const StudioShowcasePanel: React.FC<StudioShowcasePanelProps> = ({
  compact = false,
}) => {
  return (
    <div
      className={`relative w-full flex flex-col items-center justify-center overflow-hidden rounded-[2.25rem] ${
        compact ? 'h-[235px] sm:h-72 lg:h-[420px]' : 'h-72 sm:h-80 lg:h-[420px]'
      }`}
    >
      {/* Soft ambient iridescent halo behind the orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80 rounded-full blur-3xl opacity-65 dark:opacity-45 horizon-glow-pulse"
        style={{
          background:
            'radial-gradient(circle at 35% 35%, rgba(244,124,164,0.45), rgba(184,166,248,0.38) 48%, rgba(139,198,248,0.32) 78%, transparent 100%)',
        }}
      />

      {/* Glowing 3D Morphing Liquid Orb */}
      <div
        aria-hidden="true"
        className={`relative z-10 horizon-liquid-orb ${
          compact
            ? 'w-44 h-44 sm:w-52 sm:h-52 lg:w-64 lg:h-64'
            : 'w-52 h-52 sm:w-60 sm:h-60 lg:w-64 lg:h-64'
        }`}
      />

      {/* Subtle rose-to-sky waveform accent underneath */}
      <div
        aria-hidden="true"
        className="relative z-10 mt-5 flex items-center justify-center gap-[3.5px] h-7 sm:h-8"
      >
        {WAVE_BARS.map((h, i) => {
          const pct = i / (WAVE_BARS.length - 1);
          const color =
            pct < 0.35 ? '#f47ca4' : pct < 0.65 ? '#b8a6f8' : '#7ec2f8';
          return (
            <span
              key={i}
              className="w-[3px] sm:w-[3.5px] rounded-full horizon-wave-bar"
              style={{
                height: `${Math.max(18, h)}%`,
                backgroundColor: color,
                opacity: 0.72 + (h / 100) * 0.28,
                animationDelay: `${(i % 8) * 0.12}s`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};
