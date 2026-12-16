import React, { useState, useEffect } from 'react';
import { X, Share } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { useTheme } from '../../context/ThemeContext';
import { isIOSSafariBrowser, isNativeApp, isStandalonePwa } from '../../platform/env';
import { getPref, setPref } from '../../platform/storage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const IOS_DISMISSED_KEY = 'horizon_ios_install_dismissed_v1';

export const PWAInstallPrompt: React.FC = () => {
  const { isDoomsday } = useTheme();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Skip browser install banners when running natively in Capacitor or already installed
    if (isNativeApp() || isStandalonePwa()) {
      setIsInstalled(true);
      return;
    }

    // Detect iOS Safari (which does not support beforeinstallprompt)
    if (isIOSSafariBrowser() && getPref(IOS_DISMISSED_KEY) !== '1') {
      setShowIOSGuide(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    const installedHandler = () => {
      setIsInstalled(true);
      setShowBanner(false);
      setShowIOSGuide(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', installedHandler);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  const dismissIOS = () => {
    setShowIOSGuide(false);
    setPref(IOS_DISMISSED_KEY, '1');
  };

  if (isInstalled || (!showBanner && !showIOSGuide)) return null;

  return (
    <div
      className={`fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 z-50 max-w-sm border rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300 ${
        isDoomsday
          ? 'bg-[#090d0a] border-[#1D761C]/60 text-[#DBD8CC] shadow-black/70'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <HorizonLogo size="md" className="w-10 h-10" />
        <div className="min-w-0">
          <p className={`text-xs font-bold leading-tight ${isDoomsday ? 'text-[#DBD8CC]' : 'text-slate-900 dark:text-slate-100'}`}>
            Install Horizon App
          </p>
          {showBanner ? (
            <p className={`text-[11px] truncate ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'}`}>
              Add to Home Screen for fullscreen mode
            </p>
          ) : (
            <p className={`text-[11px] leading-snug flex items-center gap-1 flex-wrap mt-0.5 ${isDoomsday ? 'text-[#9ca39b]' : 'text-slate-500 dark:text-slate-400'}`}>
              <span>Tap</span>
              <Share className={`w-3 h-3 inline ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
              <span>then &ldquo;Add to Home Screen&rdquo;</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {showBanner && (
          <button
            onClick={handleInstall}
            className={`px-3 py-1.5 rounded-xl text-white text-xs font-bold transition-all shadow-sm ${
              isDoomsday
                ? 'bg-[#1D761C] hover:bg-[#155e14]'
                : 'bg-[#0492c2] hover:bg-[#037ea8]'
            }`}
          >
            Install
          </button>
        )}
        <button
          onClick={() => (showBanner ? setShowBanner(false) : dismissIOS())}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          title="Dismiss"
          aria-label="Dismiss install banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
