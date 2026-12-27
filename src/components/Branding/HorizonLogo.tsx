import React from 'react';

interface HorizonLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'badge' | 'circle' | 'bare';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<HorizonLogoProps['size']>, string> = {
  xs: 'w-6 h-6',
  sm: 'w-7 h-7',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
};

/**
 * Official Horizon brand logo mark across navigation bars, loading screens, previews, and PWA prompts.
 */
export const HorizonLogo: React.FC<HorizonLogoProps> = ({
  size = 'md',
  variant = 'badge',
  className = '',
}) => {
  const sizeCls = SIZE_CLASSES[size];

  if (variant === 'bare') {
    return (
      <img
        src="/icons/horizon-mark.png"
        alt="Horizon"
        className={`${sizeCls} object-contain select-none ${className}`}
        draggable={false}
      />
    );
  }

  if (variant === 'circle') {
    return (
      <div
        className={`${sizeCls} rounded-full bg-white flex items-center justify-center p-0.5 overflow-hidden shrink-0 ${className}`}
      >
        <img
          src="/icons/horizon-mark.png"
          alt="Horizon"
          className="w-full h-full object-contain select-none"
          draggable={false}
        />
      </div>
    );
  }

  return (
    <div
      className={`horizon-logo-badge ${sizeCls} rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 flex items-center justify-center p-1 shadow-md shadow-[#02bedd]/15 overflow-hidden shrink-0 ${className}`}
    >
      <img
        src="/icons/horizon-mark.png"
        alt="Horizon"
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
};
