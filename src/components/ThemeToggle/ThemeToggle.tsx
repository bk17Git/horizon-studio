import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  className?: string;
  variant?: 'button' | 'icon';
  glass?: boolean;
  shape?: 'rounded' | 'pill';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className = '',
  glass = false,
  shape = 'rounded',
}) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const shapeClass = shape === 'pill' ? 'rounded-full' : 'rounded-xl';
  const surfaceClass = glass
    ? `horizon-glass-btn ${isDark ? 'text-amber-300' : 'text-slate-700'}`
    : isDark
      ? 'border bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700 hover:border-slate-600'
      : 'border bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300';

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
      className={`relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 ${shapeClass} transition-all duration-200 cursor-pointer select-none active:scale-95 shrink-0 ${surfaceClass} ${className}`}
    >
      <div className="relative w-4 h-4 flex items-center justify-center pointer-events-none transition-transform duration-300 hover:rotate-12">
        {isDark ? (
          <Moon className="w-4 h-4 transition-transform duration-300 rotate-0 scale-100 text-amber-400" />
        ) : (
          <Sun className="w-4 h-4 transition-transform duration-300 rotate-0 scale-100 text-amber-500" />
        )}
      </div>
    </button>
  );
};
