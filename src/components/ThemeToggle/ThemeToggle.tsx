import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  className?: string;
  variant?: 'button' | 'icon';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();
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
      className={`relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border transition-all duration-200 cursor-pointer select-none active:scale-95 shrink-0 ${
        isDark
          ? 'bg-[#221b35] border-[#352b52] text-[#f9c3b8] hover:bg-[#2c2445]'
          : 'bg-[#fdeaf1]/75 border-[#f47ca4]/20 text-[#e86390] hover:bg-[#fdeaf1]'
      } ${className}`}
    >
      <div className="relative w-4 h-4 flex items-center justify-center pointer-events-none transition-transform duration-300 hover:rotate-12">
        {isDark ? (
          <Moon className="w-4 h-4 transition-transform duration-300 rotate-0 scale-100 text-[#c9bafa]" />
        ) : (
          <Sun className="w-4 h-4 transition-transform duration-300 rotate-0 scale-100 text-[#e86390]" />
        )}
      </div>
    </button>
  );
};
