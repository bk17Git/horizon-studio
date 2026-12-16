import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  className?: string;
  variant?: 'button' | 'icon';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { theme, toggleTheme, isDoomsday } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleTheme();
      }}
      type="button"
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl border transition-all duration-200 cursor-pointer select-none active:scale-95 shrink-0 ${
        isDoomsday
          ? 'bg-[#0b100c] border-[#585855]/50 text-[#B07D37] hover:bg-[#152416] hover:border-[#4ade80]/50'
          : isDark
            ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700 hover:border-slate-600'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
      } ${className}`}
    >
      <div className="relative w-4 h-4 flex items-center justify-center pointer-events-none transition-transform duration-300 hover:rotate-12">
        {isDark ? (
          <Moon className="w-4 h-4 transition-transform duration-300 rotate-0 scale-100 text-amber-400" />
        ) : (
          <Sun className={`w-4 h-4 transition-transform duration-300 rotate-0 scale-100 ${isDoomsday ? 'text-[#B07D37]' : 'text-amber-500'}`} />
        )}
      </div>
    </button>
  );
};
