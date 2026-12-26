import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';

export interface TurnstileWidgetHandle {
  reset: () => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      size?: 'normal' | 'compact' | 'flexible';
      action?: string;
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: (code?: string) => void;
    }
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_ID = 'cf-turnstile-api-script';
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise: Promise<TurnstileApi | null> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile || null), { once: true });
      existing.addEventListener('error', () => {
        scriptPromise = null;
        resolve(null);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.turnstile || null);
    script.onerror = () => {
      scriptPromise = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

interface TurnstileWidgetProps {
  siteKey: string;
  theme?: 'light' | 'dark' | 'auto';
  action?: string;
  onToken: (token: string | null) => void;
}

/**
 * Zero-dependency explicit-render Cloudflare Turnstile widget.
 * Never bypasses verification on failure — calls onToken(null) on error/expiry.
 */
export const TurnstileWidget = React.forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  ({ siteKey, theme = 'auto', action = 'auth_otp', onToken }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const onTokenRef = useRef(onToken);
    onTokenRef.current = onToken;
    const [loadError, setLoadError] = useState(false);

    useImperativeHandle(ref, () => ({
      reset() {
        onTokenRef.current(null);
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.reset(widgetIdRef.current);
          } catch {
            // Ignore reset race
          }
        }
      },
    }));

    useEffect(() => {
      let alive = true;
      setLoadError(false);

      loadTurnstileScript().then((api) => {
        if (!alive || !containerRef.current) return;
        if (!api) {
          setLoadError(true);
          onTokenRef.current(null);
          return;
        }
        try {
          if (widgetIdRef.current) {
            api.remove(widgetIdRef.current);
            widgetIdRef.current = null;
          }
          widgetIdRef.current = api.render(containerRef.current, {
            sitekey: siteKey,
            theme,
            size: 'flexible',
            action,
            callback: (token: string) => {
              if (alive) onTokenRef.current(token);
            },
            'expired-callback': () => {
              if (alive) onTokenRef.current(null);
            },
            'error-callback': () => {
              if (alive) {
                setLoadError(true);
                onTokenRef.current(null);
              }
            },
          });
        } catch {
          setLoadError(true);
          onTokenRef.current(null);
        }
      });

      return () => {
        alive = false;
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore unmount race
          }
          widgetIdRef.current = null;
        }
      };
    }, [siteKey, theme, action]);

    return (
      <div className="space-y-1.5" data-turnstile-wrapper>
        <div ref={containerRef} className="min-h-[65px] w-full flex items-center justify-center" />
        {loadError && (
          <p className="text-[11px] text-amber-500 text-center">
            Bot check could not load. Please check your connection or ad blocker and retry.
          </p>
        )}
      </div>
    );
  }
);

TurnstileWidget.displayName = 'TurnstileWidget';
