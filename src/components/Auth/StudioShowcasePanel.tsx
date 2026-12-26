import React from 'react';
import { Scissors, Volume2, Crop, Clock, Type, Sparkles } from 'lucide-react';

interface StudioShowcasePanelProps {
  compact?: boolean;
  isDoomsday?: boolean;
}

const TOOL_ICONS = [
  { icon: Scissors, label: 'Trim' },
  { icon: Volume2, label: 'Audio' },
  { icon: Crop, label: 'Crop' },
  { icon: Clock, label: 'Speed' },
  { icon: Type, label: 'Text' },
  { icon: Sparkles, label: 'LUT' },
];

const WAVE_BARS = [
  14, 24, 38, 22, 48, 62, 34, 52, 72, 44, 28, 66, 84, 54, 32, 60, 76, 42, 20, 48,
  68, 36, 56, 30, 44, 26, 18, 36, 50, 22, 14, 28,
];

/**
 * Framed dark editorial studio preview used on the Onboarding and Login screens.
 * Uses pure vector/CSS visuals in Horizon Studio's palette (zero external image flakiness).
 */
export const StudioShowcasePanel: React.FC<StudioShowcasePanelProps> = ({
  compact = false,
  isDoomsday = false,
}) => {
  const accentGlow = isDoomsday
    ? 'rgba(74, 222, 128, 0.28)'
    : 'rgba(2, 190, 221, 0.30)';
  const accentBorder = isDoomsday
    ? 'border-[#4ade80]/35'
    : 'border-[#02bedd]/35';
  const accentLine = isDoomsday ? '#4ade80' : '#02bedd';
  const accentSecondary = isDoomsday ? '#1D761C' : '#0492c2';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[2rem] border bg-[#060911] ${accentBorder} ${
        compact ? 'h-[235px] sm:h-72 lg:h-[430px]' : 'h-80 sm:h-96 lg:h-[430px]'
      }`}
      style={{
        boxShadow: `0 0 0 1px rgba(255,255,255,0.03) inset, 0 24px 80px -24px ${accentGlow}`,
      }}
    >
      {/* Ambient radial lighting */}
      <div
        className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full blur-3xl horizon-glow-pulse"
        style={{ background: accentGlow }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full blur-3xl horizon-glow-pulse"
        style={{
          background: isDoomsday ? 'rgba(29, 118, 28, 0.34)' : 'rgba(14, 116, 144, 0.32)',
          animationDelay: '1.6s',
        }}
      />

      {/* Subtle architectural grid texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Floating angled inner frame matching reference aesthetic */}
      <div className="relative flex h-full w-full flex-col justify-center gap-4 px-4 sm:px-7">
        {/* Waveform ribbon */}
        <div
          className="horizon-tilt-float -rotate-[8deg] self-center w-[112%] rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-md px-5 py-3.5"
          style={{
            boxShadow: `0 10px 40px -12px ${accentGlow}`,
          }}
        >
          <div className="flex items-center justify-between gap-[3px] h-12">
            {WAVE_BARS.map((h, i) => (
              <span
                key={i}
                className="flex-1 rounded-full horizon-wave-bar"
                style={{
                  height: `${h}%`,
                  background: `linear-gradient(180deg, ${accentLine}, ${accentSecondary})`,
                  opacity: 0.45 + (h / 100) * 0.55,
                  animationDelay: `${(i % 10) * 0.11}s`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Angled floating tool dock */}
        <div
          className="horizon-tilt-float-reverse -rotate-[8deg] self-center w-[110%] rounded-2xl border border-white/15 bg-[#090f1d]/90 backdrop-blur-xl px-4 py-3.5 shadow-2xl"
        >
          <div className="flex items-center justify-around gap-2">
            {TOOL_ICONS.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex flex-col items-center gap-1 text-white/90"
              >
                <span className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-white/[0.06] border border-white/10">
                  <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                </span>
                <span className="text-[9px] font-semibold tracking-wide text-slate-400">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Stylized multi-clip filmstrip */}
        <div
          className="horizon-tilt-float -rotate-[8deg] self-end -mr-6 flex w-[82%] items-center gap-1.5 rounded-2xl border p-1.5 bg-[#0b1220]/90 backdrop-blur-md"
          style={{
            borderColor: isDoomsday ? 'rgba(74, 222, 128, 0.45)' : 'rgba(2, 190, 221, 0.45)',
            boxShadow: `0 12px 30px -10px ${accentGlow}`,
          }}
        >
          {[
            'linear-gradient(135deg, #0ea5e9 0%, #0369a1 45%, #0f172a 100%)',
            'linear-gradient(135deg, #38bdf8 0%, #0284c7 45%, #1e293b 100%)',
            'linear-gradient(135deg, #f59e0b 0%, #ea580c 45%, #1e1b4b 100%)',
            'linear-gradient(135deg, #06b6d4 0%, #0e7490 50%, #090d16 100%)',
            'linear-gradient(135deg, #22d3ee 0%, #0284c7 50%, #0f172a 100%)',
          ].map((bg, i) => (
            <div
              key={i}
              className="relative h-10 sm:h-12 flex-1 overflow-hidden rounded-lg border border-white/15"
              style={{
                background: isDoomsday
                  ? `linear-gradient(135deg, ${i % 2 === 0 ? '#1D761C' : '#4ade80'} 0%, #0b190c 60%, #050606 100%)`
                  : bg,
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/15" />
            </div>
          ))}
        </div>
      </div>

      {/* Bottom fade vignette */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#060911] to-transparent" />
    </div>
  );
};
