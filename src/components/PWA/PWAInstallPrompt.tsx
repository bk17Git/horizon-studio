import React, { useState, useEffect } from 'react';
import { X, Share } from 'lucide-react';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { isIOSSafariBrowser, isNativeApp, isStandalonePwa } from '../../platform/env';
import { getPref, setPref } from '../../platform/storage';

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
    <div className="fixed bottom-24 md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-50 max-w-sm border rounded-[1.5rem] p-3.5 shadow-morfy flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300 bg-white/95 dark:bg-[#171324]/95 backdrop-blur-xl border-[#ece8f1] dark:border-[#2a233d]">
      <div className="flex items-center gap-3 min-w-0">
        <HorizonLogo size="md" className="w-10 h-10" />
        <div className="min-w-0">
          <p className="text-xs font-bold leading-tight text-[#1f1e24] dark:text-[#f6f3fa]">
            Install Horizon App
          </p>
          {showBanner ? (
            <p className="text-[11px] truncate text-[#777382] dark:text-[#a69fb8]">
              Add to Home Screen for fullscreen mode
            </p>
          ) : (
            <p className="text-[11px] leading-snug flex items-center gap-1 flex-wrap mt-0.5 text-[#777382] dark:text-[#a69fb8]">
              <span>Tap</span>
              <Share className="w-3 h-3 inline text-[#f47ca4]" />
              <span>then &ldquo;Add to Home Screen&rdquo;</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {showBanner && (
          <button
            onClick={handleInstall}
            className="px-3.5 py-1.5 rounded-full text-white text-xs font-bold transition-all shadow-morfy-rose bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] hover:opacity-95"
          >
            Install
          </button>
        )}
        <button
          onClick={() => (showBanner ? setShowBanner(false) : dismissIOS())}
          className="p-1.5 rounded-full text-[#9895a3] hover:text-[#1f1e24] dark:hover:text-white hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] transition-colors"
          title="Dismiss"
          aria-label="Dismiss install banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
