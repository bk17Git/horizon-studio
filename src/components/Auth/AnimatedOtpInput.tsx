import React, { useEffect, useRef, useState } from 'react';
import { normalizeOtpCode } from '../../utils/authValidation';

export type OtpAnimationPhase = 'idle' | 'checking' | 'error' | 'verified';

interface AnimatedOtpInputProps {
  value: string;
  onChange: (digits: string) => void;
  phase: OtpAnimationPhase;
  onComplete?: (code: string) => void;
  disabled?: boolean;
  isDoomsday?: boolean;
}

/**
 * Apple-style 4–4 split capsule 8-digit OTP input with spring wind-up checking state,
 * seam-opening red "!" error state, and fold-into-checkmark verified state.
 * Backed by a real transparent <input> for native paste, keyboard, and SMS/email autofill.
 */
export const AnimatedOtpInput: React.FC<AnimatedOtpInputProps> = ({
  value,
  onChange,
  phase,
  onComplete,
  disabled = false,
  isDoomsday = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [lastTypedIdx, setLastTypedIdx] = useState<number | null>(null);
  const prevLenRef = useRef(value.length);
  const popTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const prevLen = prevLenRef.current;
    if (value.length > prevLen) {
      setLastTypedIdx(value.length - 1);
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
      popTimerRef.current = window.setTimeout(() => setLastTypedIdx(null), 320);
    } else if (value.length < prevLen) {
      setLastTypedIdx(null);
    }
    prevLenRef.current = value.length;

    if (value.length === 8 && prevLen < 8 && phase === 'idle' && onComplete) {
      onComplete(value);
    }
  }, [value, phase, onComplete]);

  useEffect(() => {
    return () => {
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    };
  }, []);

  const leftDigits = [value[0] || '', value[1] || '', value[2] || '', value[3] || ''];
  const rightDigits = [value[4] || '', value[5] || '', value[6] || '', value[7] || ''];
  const leftFull = value.length >= 4;
  const rightFull = value.length === 8;
  const activeIdx = Math.min(value.length, 7);
  const joined = phase === 'checking' || phase === 'verified';
  const showFold = phase === 'verified';

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled || phase === 'checking' || phase === 'verified') return;
    const next = normalizeOtpCode(e.target.value).slice(0, 8);
    onChange(next);
  };

  const renderSlot = (char: string, globalIdx: number, halfFull: boolean) => {
    const isActive = isFocused && phase === 'idle' && globalIdx === activeIdx && !char;
    const justPopped = lastTypedIdx === globalIdx && Boolean(char) && phase === 'idle';
    const isError = phase === 'error';

    return (
      <span
        key={globalIdx}
        className={`relative flex h-9 w-6 sm:h-10 sm:w-8 items-center justify-center text-base sm:text-lg font-bold font-mono select-none transition-all duration-300 ${
          showFold ? 'otp-digit-pour' : ''
        }`}
        style={
          showFold
            ? {
                transitionDelay: `${Math.abs(globalIdx - 3.5) * 22}ms`,
              }
            : undefined
        }
      >
        {/* Active empty slot elevated circular cursor cap */}
        {isActive && (
          <span
            className={`absolute inset-0 m-auto h-7 w-7 sm:h-8 sm:w-8 rounded-full border shadow-sm transition-transform duration-150 ${
              isDoomsday
                ? 'bg-[#122014] border-[#4ade80]/55'
                : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-500'
            }`}
          >
            <span
              className={`absolute left-1/2 top-1/2 h-3.5 w-[1.5px] -translate-x-1/2 -translate-y-1/2 rounded-full otp-caret-blink ${
                isDoomsday ? 'bg-[#4ade80]' : 'bg-slate-900 dark:bg-white'
              }`}
            />
          </span>
        )}

        {/* Pop bubble on newly entered digit before half snaps solid */}
        {justPopped && !halfFull && (
          <span
            className={`absolute inset-0 m-auto h-7 w-7 sm:h-8 sm:w-8 rounded-full otp-digit-pop-bg ${
              isDoomsday ? 'bg-[#4ade80]' : 'bg-slate-950 dark:bg-white'
            }`}
          />
        )}

        {/* Digit or muted placeholder dot */}
        {char ? (
          <span
            className={`relative z-10 leading-none transition-all duration-200 ${
              justPopped ? 'otp-digit-pop' : ''
            } ${
              isError
                ? 'text-rose-600 dark:text-rose-300'
                : justPopped && !halfFull
                  ? isDoomsday
                    ? 'text-[#050606]'
                    : 'text-white dark:text-slate-950'
                  : halfFull || joined
                    ? isDoomsday
                      ? 'text-[#050606]'
                      : 'text-white dark:text-slate-950'
                    : isDoomsday
                      ? 'text-[#DBD8CC]'
                      : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {char}
          </span>
        ) : (
          !isActive && (
            <span
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                isError
                  ? 'bg-rose-400/70'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
          )
        )}
      </span>
    );
  };

  const pillClass = (halfFull: boolean) => {
    if (phase === 'error') {
      return 'bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-500/60 shadow-[0_6px_18px_-8px_rgba(244,63,94,0.45)]';
    }
    if (halfFull || joined) {
      return isDoomsday
        ? 'bg-[#4ade80] border-[#4ade80] shadow-[0_10px_28px_-10px_rgba(74,222,128,0.55)]'
        : 'bg-[#0b0b0c] dark:bg-white border-[#0b0b0c] dark:border-white shadow-[0_10px_28px_-10px_rgba(15,23,42,0.55)]';
    }
    return isDoomsday
      ? 'bg-[#090d0a] border-[#585855]/60'
      : 'bg-[#f3f3f5] dark:bg-slate-800/80 border-[#e5e7eb] dark:border-slate-700';
  };

  return (
    <div
      data-otp-phase={phase}
      onClick={() => inputRef.current?.focus()}
      className="relative mx-auto flex h-28 w-full max-w-[360px] items-center justify-center cursor-text"
    >
      {/* Real accessible input for keyboard, paste, backspace, and iOS/Android autofill */}
      <input
        ref={inputRef}
        id="horizon-auth-otp"
        data-input="auth-otp"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={8}
        disabled={disabled || phase === 'checking' || phase === 'verified'}
        aria-label="8-digit verification code"
        value={value}
        onChange={handleInput}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        className="absolute inset-0 z-30 h-full w-full cursor-text opacity-0"
      />

      {/* Signature Verified Checkmark + Expanding Ring */}
      {showFold && (
        <div
          data-otp-verified-mark
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <span className="otp-halo-ring absolute h-20 w-20 rounded-full border-2 border-emerald-400/50" />
          <svg
            viewBox="0 0 64 64"
            className="h-20 w-20 overflow-visible otp-check-pop"
            aria-hidden="true"
          >
            <path
              d="M14 34 L26 46 L50 18"
              fill="none"
              stroke="#22c55e"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="otp-check-draw"
            />
          </svg>
        </div>
      )}

      {/* Joined / Splitting Pill Stage */}
      <div
        className={`relative z-10 flex items-center justify-center ${
          phase === 'checking'
            ? 'otp-spring-windup'
            : phase === 'error'
              ? 'otp-seam-shake'
              : ''
        }`}
      >
        {/* Left 4-digit half (hinges at right-center during verified fold) */}
        <div
          className={`flex items-center gap-0.5 px-2 sm:px-2.5 py-1 rounded-full border transition-all ${pillClass(
            leftFull
          )} ${
            joined ? 'rounded-r-none border-r-0 pr-1.5' : ''
          } ${
            showFold
              ? 'otp-fold-left'
              : 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{ transformOrigin: 'right center' }}
        >
          {leftDigits.map((ch, idx) => renderSlot(ch, idx, leftFull))}
        </div>

        {/* Center Seam Pivot: Dash (idle) -> Dot (checking) -> Red "!" (error) -> Green Elbow (verified) */}
        <div
          className={`relative flex items-center justify-center transition-all duration-300 ${
            joined ? 'w-2.5 -mx-[2px] z-20' : phase === 'error' ? 'w-6' : 'w-4 sm:w-5'
          } ${showFold ? 'otp-pivot-fade' : ''}`}
          aria-hidden="true"
        >
          {phase === 'error' ? (
            <span className="otp-bang-pop inline-flex h-8 w-5 items-center justify-center text-2xl font-black leading-none text-rose-500">
              !
            </span>
          ) : phase === 'checking' ? (
            <span className="h-2 w-2 rounded-full bg-white/80 dark:bg-slate-900/70 otp-pivot-pulse" />
          ) : phase === 'verified' ? (
            <span className="h-3 w-3 rounded-full bg-emerald-500 shadow-[0_0_16px_rgba(34,197,94,0.85)]" />
          ) : (
            <span
              className={`h-[2px] w-2 rounded-full transition-colors ${
                value.length > 0
                  ? isDoomsday
                    ? 'bg-[#4ade80]/70'
                    : 'bg-slate-400 dark:bg-slate-500'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
          )}
        </div>

        {/* Right 4-digit half (hinges at left-center during verified fold) */}
        <div
          className={`flex items-center gap-0.5 px-2 sm:px-2.5 py-1 rounded-full border transition-all ${pillClass(
            rightFull
          )} ${
            joined ? 'rounded-l-none border-l-0 pl-1.5' : ''
          } ${
            showFold
              ? 'otp-fold-right'
              : 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{ transformOrigin: 'left center' }}
        >
          {rightDigits.map((ch, idx) => renderSlot(ch, idx + 4, rightFull))}
        </div>
      </div>
    </div>
  );
};
