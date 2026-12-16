import React, { useEffect, useState } from 'react';

export type DoomEffectBurst = {
  id: number;
  mode: 'summon' | 'rewind';
  x: number;
  y: number;
} | null;

const SPARK_COUNT = 22;

/**
 * Lightweight zero-asset Web Audio synth for Doctor Doom's arcane decree & Time Platform rewind.
 * Fails silently if browser autoplay policy blocks Web Audio before interaction.
 */
export function playDoomDecreeAudio(mode: 'summon' | 'rewind'): void {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.14, now);
    master.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    master.connect(ctx.destination);

    // Metallic titanium resonance + mystic triad
    const freqs = mode === 'summon' ? [65.41, 98.0, 155.56, 311.13] : [311.13, 196.0, 130.81];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(
        mode === 'summon' ? f * 0.72 : f * 1.25,
        now + 0.85
      );

      g.gain.setValueAtTime(idx === 0 ? 0.55 : 0.35 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.88);

      osc.connect(g);
      g.connect(master);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.92);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1100);
  } catch {
    // Audio playback optional; keep UI resilient
  }
}

interface DoomDecreeOverlayProps {
  burst: DoomEffectBurst;
}

/**
 * Full-viewport non-blocking Doctor Doom visual burst overlay:
 * - Casting mode ("summon"): Emerald Eldritch Rune Mandala + Titanium Hex Force-Field + Kirby Krackle sparks
 * - Rewind mode ("rewind"): Latverian Bronze & Emerald Time Platform temporal rings
 */
export const DoomDecreeOverlay: React.FC<DoomDecreeOverlayProps> = ({ burst }) => {
  const [visibleBurst, setVisibleBurst] = useState<DoomEffectBurst>(null);

  useEffect(() => {
    if (!burst) return;
    setVisibleBurst(burst);
    const timer = window.setTimeout(() => {
      setVisibleBurst((curr) => (curr?.id === burst.id ? null : curr));
    }, 1450);
    return () => window.clearTimeout(timer);
  }, [burst]);

  if (!visibleBurst) return null;

  const isSummon = visibleBurst.mode === 'summon';
  const primaryHex = isSummon ? '#4ade80' : '#B07D37';
  const secondaryHex = isSummon ? '#1D761C' : '#4ade80';

  return (
    <div
      key={visibleBurst.id}
      aria-hidden="true"
      data-doom-burst={visibleBurst.mode}
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden"
    >
      {/* Brief arcane/temporal atmospheric wash */}
      <div
        className="absolute inset-0 horizon-doom-flash"
        style={{
          background: isSummon
            ? 'radial-gradient(circle at 50% 45%, rgba(29,118,28,0.42), rgba(5,6,6,0.28) 65%, transparent 100%)'
            : 'radial-gradient(circle at 50% 50%, rgba(176,125,55,0.34), rgba(29,118,28,0.22) 60%, transparent 100%)',
        }}
      />

      {/* Centered-at-click Eldritch Mandala / Time Platform Ring */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{
          left: visibleBurst.x,
          top: visibleBurst.y,
        }}
      >
        {/* Expanding hexagonal shockwave wave */}
        <svg
          width="320"
          height="320"
          viewBox="0 0 200 200"
          className="horizon-doom-mandala -translate-x-1/2 -translate-y-1/2 absolute left-1/2 top-1/2"
        >
          <circle
            cx="100"
            cy="100"
            r="92"
            fill="none"
            stroke={primaryHex}
            strokeWidth="1.6"
            strokeDasharray="8 6"
            opacity="0.9"
          />
          <circle
            cx="100"
            cy="100"
            r="74"
            fill="none"
            stroke={secondaryHex}
            strokeWidth="1.4"
            opacity="0.85"
          />
          {/* Sacred geometry hexagram + diamond facets */}
          <polygon
            points="100,14 174,57 174,143 100,186 26,143 26,57"
            fill="none"
            stroke={primaryHex}
            strokeWidth="1.4"
            opacity="0.85"
          />
          <polygon
            points="100,26 164,137 36,137"
            fill="none"
            stroke={primaryHex}
            strokeWidth="1.2"
            opacity="0.75"
          />
          <polygon
            points="100,174 164,63 36,63"
            fill="none"
            stroke={isSummon ? '#DBD8CC' : '#B07D37'}
            strokeWidth="1.1"
            opacity="0.75"
          />
          {/* Rune ticks around circumference */}
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = (i * 30 * Math.PI) / 180;
            const x1 = 100 + Math.cos(angle) * 78;
            const y1 = 100 + Math.sin(angle) * 78;
            const x2 = 100 + Math.cos(angle) * 90;
            const y2 = 100 + Math.sin(angle) * 90;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={i % 2 === 0 ? primaryHex : '#DBD8CC'}
                strokeWidth="2"
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* Kirby Krackle / Arcane Particle Burst */}
        {Array.from({ length: SPARK_COUNT }).map((_, idx) => {
          const angleDeg = (idx * 360) / SPARK_COUNT + (idx % 2 === 0 ? 7 : -5);
          const dist = 85 + (idx % 4) * 42;
          const size = idx % 3 === 0 ? 10 : idx % 2 === 0 ? 7 : 5;
          return (
            <span
              key={idx}
              className="horizon-doom-spark absolute left-0 top-0 rounded-full"
              style={
                {
                  width: `${size}px`,
                  height: `${size}px`,
                  backgroundColor: idx % 5 === 0 ? '#050606' : idx % 3 === 0 ? '#DBD8CC' : primaryHex,
                  border: idx % 5 === 0 ? `1.5px solid ${primaryHex}` : 'none',
                  boxShadow: `0 0 12px ${primaryHex}`,
                  '--doom-tx': `${Math.cos((angleDeg * Math.PI) / 180) * dist}px`,
                  '--doom-ty': `${Math.sin((angleDeg * Math.PI) / 180) * dist}px`,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>
    </div>
  );
};
