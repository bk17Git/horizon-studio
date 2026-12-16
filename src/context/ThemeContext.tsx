import React, { createContext, useContext, useState, useEffect } from 'react';
import { isDarkPreferredBySystem } from '../platform/env';
import { getPref, setPref } from '../platform/storage';
import { DOOMSDAY_EVENT_ENABLED } from '../data/doomsdayAssets';

type Theme = 'light' | 'dark';
export type SiteLook = 'classic' | 'doomsday';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  siteLook: SiteLook;
  isDoomsday: boolean;
  setSiteLook: (look: SiteLook) => void;
  toggleSiteLook: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyThemeToDOM(t: Theme, look: SiteLook) {
  const root = document.documentElement;
  const body = document.body;

  root.setAttribute('data-horizon-look', look);

  if (t === 'dark') {
    root.classList.add('dark');
    if (body) body.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    if (body) body.classList.remove('dark');
    root.style.colorScheme = look === 'doomsday' ? 'dark' : 'light';
  }

  // Update theme-color meta tag for mobile browsers & PWA
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute(
      'content',
      look === 'doomsday' ? '#050606' : t === 'dark' ? '#0f172a' : '#ffffff'
    );
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = getPref('horizon-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return isDarkPreferredBySystem() ? 'dark' : 'light';
  });

  const [siteLook, setSiteLookState] = useState<SiteLook>(() => {
    if (!DOOMSDAY_EVENT_ENABLED) return 'classic';
    const savedLook = getPref('horizon-look');
    if (savedLook === 'classic' || savedLook === 'doomsday') return savedLook;
    return 'classic';
  });

  const activeLook: SiteLook = DOOMSDAY_EVENT_ENABLED ? siteLook : 'classic';

  useEffect(() => {
    applyThemeToDOM(theme, activeLook);
    setPref('horizon-theme', theme);
    if (DOOMSDAY_EVENT_ENABLED) {
      setPref('horizon-look', siteLook);
    }
  }, [theme, siteLook, activeLook]);

  const toggleTheme = () => {
    const nextTheme: Theme = theme === 'light' ? 'dark' : 'light';
    applyThemeToDOM(nextTheme, activeLook);
    setPref('horizon-theme', nextTheme);
    setThemeState(nextTheme);
  };

  const setTheme = (t: Theme) => {
    applyThemeToDOM(t, activeLook);
    setPref('horizon-theme', t);
    setThemeState(t);
  };

  const setSiteLook = (look: SiteLook) => {
    if (!DOOMSDAY_EVENT_ENABLED) return;
    applyThemeToDOM(theme, look);
    setPref('horizon-look', look);
    setSiteLookState(look);
  };

  const toggleSiteLook = () => {
    setSiteLook(siteLook === 'doomsday' ? 'classic' : 'doomsday');
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        siteLook: activeLook,
        isDoomsday: activeLook === 'doomsday',
        setSiteLook,
        toggleSiteLook,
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
