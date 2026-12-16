import React from 'react';

interface DoomTriggerButtonProps {
  active: boolean;
  onTrigger: (origin: { x: number; y: number }) => void;
  compact?: boolean;
  className?: string;
}

/**
 * Tactile Doctor Doom Easter Egg Seal Button (inspired by Google's Thanos Gauntlet,
 * themed authentically around Doctor Doom's Titanium Mask, Eldritch Runes, and Time Platform).
 */
export const DoomTriggerButton: React.FC<DoomTriggerButtonProps> = ({
  active,
  onTrigger,
  compact = false,
  className = '',
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onTrigger({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  return (
    <button
      type="button"
      data-action="doom-decree"
      aria-pressed={active}
      onClick={handleClick}
      title={
        active
          ? 'Activate Doom’s Time Platform to restore Horizon Studio'
          : 'Unleash Doctor Doom’s Arcane Decree across the page'
      }
      className={`horizon-cta-shine group relative inline-flex items-center gap-2.5 rounded-2xl border font-bold transition-all duration-300 cursor-pointer active:scale-[0.96] ${
        compact ? 'px-3.5 py-2 text-xs' : 'px-5 py-3.5 text-sm'
      } ${
        active
          ? 'bg-[#152416] hover:bg-[#1D761C]/90 text-[#DBD8CC] border-[#B07D37]/80 shadow-[0_0_24px_rgba(176,125,55,0.35)]'
          : 'bg-[#090d0a] hover:bg-[#152416] text-[#DBD8CC] border-[#4ade80]/45 hover:border-[#4ade80] shadow-[0_0_20px_rgba(29,118,28,0.28)]'
      } ${className}`}
    >
      {/* Glowing Doctor Doom Iron Mask & Cloaked Emblem SVG */}
      <span
        className={`relative flex items-center justify-center rounded-xl shrink-0 transition-transform duration-300 group-hover:scale-110 ${
          compact ? 'w-6 h-6' : 'w-8 h-8'
        } ${
          active
            ? 'bg-[#2a1f10] border border-[#B07D37]/60'
            : 'bg-[#152416] border border-[#4ade80]/40'
        }`}
      >
        {active ? (
          /* Time Platform Revolving Ring Icon */
          <svg
            viewBox="0 0 32 32"
            className="w-5 h-5 animate-spin"
            style={{ animationDuration: '6s' }}
          >
            <circle cx="16" cy="16" r="12" fill="none" stroke="#B07D37" strokeWidth="1.8" strokeDasharray="4 3" />
            <circle cx="16" cy="16" r="7.5" fill="none" stroke="#4ade80" strokeWidth="1.4" />
            <circle cx="16" cy="16" r="2.5" fill="#4ade80" />
          </svg>
        ) : (
          /* Victor von Doom Titanium Mask + Cloak Hood SVG */
          <svg viewBox="0 0 32 32" className="w-5 h-5">
            {/* Cloak Hood */}
            <path
              d="M6 27C6 16 10 5 16 5C22 5 26 16 26 27H6Z"
              fill="#152416"
              stroke="#4ade80"
              strokeWidth="1.2"
            />
            {/* Metallic Faceplate */}
            <path
              d="M11 11L16 9L21 11L20.5 21L16 24L11.5 21Z"
              fill="#8c9188"
              stroke="#DBD8CC"
              strokeWidth="1"
            />
            {/* Glowing Emerald Eye Slits */}
            <polygon points="12.5,14.5 15.2,15.3 13,16" fill="#4ade80" />
            <polygon points="19.5,14.5 16.8,15.3 19,16" fill="#4ade80" />
            {/* Vertical Armor Mouth Grille */}
            <line x1="14.2" y1="18.2" x2="14.2" y2="21.5" stroke="#050606" strokeWidth="0.9" />
            <line x1="16" y1="18.2" x2="16" y2="21.8" stroke="#050606" strokeWidth="0.9" />
            <line x1="17.8" y1="18.2" x2="17.8" y2="21.5" stroke="#050606" strokeWidth="0.9" />
          </svg>
        )}
      </span>

      <span className="flex flex-col items-start text-left leading-tight">
        <span className="font-extrabold tracking-tight flex items-center gap-1.5">
          <span>{active ? 'Time Platform' : 'Invoke Doom'}</span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              active ? 'bg-[#B07D37] animate-ping' : 'bg-[#4ade80] horizon-dot-halo'
            }`}
          />
        </span>
        <span className="text-[10px] font-medium text-[#9ca39b]">
          {active ? 'Restore Classic Horizon' : 'All Canvas Belongs to Doom'}
        </span>
      </span>
    </button>
  );
};
