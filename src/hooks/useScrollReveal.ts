import { useEffect, useRef, useState } from 'react';

interface ScrollRevealOptions {
  /** Reveal threshold (0-1). Keep small so tall sections reveal cleanly on mobile. */
  threshold?: number;
  /** Viewport margin to start entrance slightly ahead of scroll arrival. */
  rootMargin?: string;
}

/**
 * Lightweight IntersectionObserver hook for GPU-accelerated scroll entrances.
 * Elements already inside the initial viewport resolve visible immediately.
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>(
  options: ScrollRevealOptions = {}
): { ref: React.RefObject<T | null>; isRevealed: boolean } {
  const { threshold = 0.01, rootMargin = '220px 0px' } = options;
  const ref = useRef<T | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || isRevealed) return;

    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setIsRevealed(true);
      return;
    }

    const checkVisible = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;
      return rect.top <= window.innerHeight + 180;
    };

    if (checkVisible() || typeof IntersectionObserver === 'undefined') {
      setIsRevealed(true);
      return;
    }

    const reveal = () => {
      setIsRevealed(true);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };

    const onScroll = () => {
      if (checkVisible()) reveal();
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 180) {
            reveal();
            break;
          }
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [isRevealed, threshold, rootMargin]);

  return { ref, isRevealed };
}
