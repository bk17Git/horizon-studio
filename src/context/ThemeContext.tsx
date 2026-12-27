import React, { createContext, useContext, useState, useEffect } from 'react';
import { isDarkPreferredBySystem } from '../platform/env';
import { getPref, setPref } from '../platform/storage';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyThemeToDOM(t: Theme) {
  const root = document.documentElement;
  const body = document.body;

  if (t === 'dark') {
    root.classList.add('dark');
    if (body) body.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    if (body) body.classList.remove('dark');
    root.style.colorScheme = 'light';
  }

  // Update theme-color meta tag for mobile browsers & PWA
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', t === 'dark' ? '#0e0b16' : '#faf8fb');
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = getPref('horizon-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return isDarkPreferredBySystem() ? 'dark' : 'light';
  });

  useEffect(() => {
    applyThemeToDOM(theme);
    setPref('horizon-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme: Theme = theme === 'light' ? 'dark' : 'light';
    applyThemeToDOM(nextTheme);
    setPref('horizon-theme', nextTheme);
    setThemeState(nextTheme);
  };

  const setTheme = (t: Theme) => {
    applyThemeToDOM(t);
    setPref('horizon-theme', t);
    setThemeState(t);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
