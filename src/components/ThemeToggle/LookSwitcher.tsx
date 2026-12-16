import React from 'react';
import { SunMoon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { DOOMSDAY_EVENT_ENABLED } from '../../data/doomsdayAssets';

interface LookSwitcherProps {
  compact?: boolean;
}

/**
 * Top-bar Classic look button allowing instant one-click restoration
 * to Classic Horizon Studio whenever Doom's theme is active.
 */
export const LookSwitcher: React.FC<LookSwitcherProps> = ({ compact = false }) => {
  const { siteLook, setSiteLook } = useTheme();
  if (!DOOMSDAY_EVENT_ENABLED) return null;
  const isDoomsday = siteLook === 'doomsday';

  return (
    <button
      type="button"
      data-look-tab="classic"
      aria-pressed={!isDoomsday}
      onClick={() => setSiteLook('classic')}
      title={isDoomsday ? 'Restore Classic Horizon theme' : 'Classic Horizon theme active'}
      className={`inline-flex items-center gap-1 rounded-xl border font-bold transition-all cursor-pointer active:scale-95 shrink-0 ${
        compact ? 'px-2 sm:px-2.5 py-1.5 text-[10px] sm:text-[11px]' : 'px-3 py-1.5 text-xs'
      } ${
        isDoomsday
          ? 'bg-[#090d0a] hover:bg-[#152416] text-[#DBD8CC] border-[#4ade80]/50 shadow-[0_0_14px_rgba(29,118,28,0.28)]'
          : 'bg-slate-100 dark:bg-slate-800 text-[#0492c2] dark:text-sky-400 border-slate-200 dark:border-slate-700 shadow-sm'
      }`}
    >
      <SunMoon className="w-3.5 h-3.5 shrink-0" />
      <span>Classic</span>
    </button>
  );
};
