import React, { useState, useEffect } from 'react';
import { X, Share } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const IOS_DISMISSED_KEY = 'horizon_ios_install_dismissed_v1';

export const PWAInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already running in standalone PWA mode
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    // Detect iOS Safari (which does not support beforeinstallprompt)
    const ua = navigator.userAgent;
    const isIOS = /iPhone|iPad|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    if (isIOS && isSafari) {
      try {
        if (localStorage.getItem(IOS_DISMISSED_KEY) !== '1') {
          setShowIOSGuide(true);
        }
      } catch {
        setShowIOSGuide(true);
      }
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
    try {
      localStorage.setItem(IOS_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage failures in private mode
    }
  };

  if (isInstalled || (!showBanner && !showIOSGuide)) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 z-50 max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="flex items-center gap-3 min-w-0">
        <HorizonLogo size="md" className="w-10 h-10" />
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
            Install Horizon App
          </p>
          {showBanner ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Add to Home Screen for fullscreen mode
            </p>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug flex items-center gap-1 flex-wrap mt-0.5">
              <span>Tap</span>
              <Share className="w-3 h-3 text-[#0492c2] inline" />
              <span>then &ldquo;Add to Home Screen&rdquo;</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {showBanner && (
          <button
            onClick={handleInstall}
            className="px-3 py-1.5 rounded-xl bg-[#0492c2] hover:bg-[#037ea8] text-white text-xs font-bold transition-all shadow-sm"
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
