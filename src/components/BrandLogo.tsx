import React from 'react';
import pitchcraftLogo from '../assets/images/pitchcraft_logo_1796553496613.jpg';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  wordmarkClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-7 h-7 rounded-md',
  md: 'w-8 h-8 rounded-lg',
  lg: 'w-10 h-10 rounded-xl',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  wordmarkClassName = 'font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white',
}) => {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <img
        src={pitchcraftLogo}
        alt="PitchCraft AI logo"
        referrerPolicy="no-referrer"
        className={`${SIZE_CLASSES[size]} object-cover shrink-0 border border-indigo-500/20 shadow-xs`}
      />
      {showWordmark && <span className={wordmarkClassName}>PitchCraft AI</span>}
    </span>
  );
};
