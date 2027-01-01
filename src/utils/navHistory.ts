import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const NAV_STACK_KEY = 'horizon_nav_stack_v1';
const MAX_STACK = 25;

// Routes we never want an in-app Back arrow to drop a signed-in user onto
const NON_BACK_PREFIXES = ['/login', '/onboarding', '/auth/callback'];

let memoryStack: string[] = [];
let hydrated = false;
let suppressNextPushPath: string | null = null;

function isNonBackPath(fullPath: string): boolean {
  const pathname = fullPath.split('?')[0] || '/';
  return NON_BACK_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function readStack(): string[] {
  if (hydrated) return memoryStack;
  hydrated = true;
  if (typeof window === 'undefined') return memoryStack;
  try {
    const raw = window.sessionStorage.getItem(NAV_STACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryStack = parsed.filter((x): x is string => typeof x === 'string' && x.startsWith('/'));
      }
    }
  } catch {
    // Ignore storage restriction
  }
  return memoryStack;
}

function writeStack(next: string[]): void {
  memoryStack = next.slice(-MAX_STACK);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify(memoryStack));
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Pure helper used by both runtime routing and unit tests.
 */
export function computePushedStack(stack: string[], nextPath: string): string[] {
  if (!nextPath.startsWith('/') || isNonBackPath(nextPath)) return stack;
  if (stack.length > 0 && stack[stack.length - 1] === nextPath) return stack;
  return [...stack, nextPath].slice(-MAX_STACK);
}

/**
 * Pure helper that walks backward to the most recent distinct in-app route.
 */
export function computePoppedBackTarget(
  stack: string[],
  currentPath: string,
  fallbackPath: string = '/'
): { target: string; nextStack: string[] } {
  const nextStack = [...stack];
  while (nextStack.length > 0 && nextStack[nextStack.length - 1] === currentPath) {
    nextStack.pop();
  }
  while (nextStack.length > 0 && isNonBackPath(nextStack[nextStack.length - 1])) {
    nextStack.pop();
  }
  const target = nextStack.length > 0 ? nextStack[nextStack.length - 1] : fallbackPath;
  return { target, nextStack };
}

export function recordVisitedRoute(fullPath: string): void {
  if (suppressNextPushPath && suppressNextPushPath === fullPath) {
    suppressNextPushPath = null;
    return;
  }
  suppressNextPushPath = null;
  const stack = readStack();
  const next = computePushedStack(stack, fullPath);
  if (next !== stack) {
    writeStack(next);
  }
}

export function popPreviousRoute(currentFullPath: string, fallbackPath: string = '/'): string {
  const stack = readStack();
  const { target, nextStack } = computePoppedBackTarget(stack, currentFullPath, fallbackPath);
  writeStack(nextStack);
  suppressNextPushPath = target;
  return target;
}

/**
 * Reliable in-app Back arrow hook:
 * - Always walks back through actual pages visited inside Horizon.
 * - Never sends users to /login, /onboarding, or outside Horizon to an external site.
 * - Uses { replace: true } after popping our stack so repeated Back taps never ping-pong.
 */
export function useSafeBack(fallbackPath: string = '/') {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(
    (overrideFallback?: string) => {
      const current = `${location.pathname}${location.search}`;
      const target = popPreviousRoute(current, overrideFallback ?? fallbackPath);
      navigate(target, { replace: true });
    },
    [navigate, location.pathname, location.search, fallbackPath]
  );
}
