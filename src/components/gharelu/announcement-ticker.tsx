'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Language, Theme } from '@/app/page';
import { AnnouncementSettings } from '@/lib/announcement-manager';

interface AnnouncementTickerProps {
  settings: AnnouncementSettings | null;
  lang: Language;
  theme: Theme;
}

/**
 * Static Color Mapping to prevent Tailwind Purging.
 * These classes are now explicitly defined in a file Tailwind scans.
 */
const COLOR_MAP: Record<string, string> = {
  red: 'text-red-600',
  green: 'text-emerald-600',
  neem: 'text-[#14532D]',
  gold: 'text-amber-500',
  blue: 'text-blue-600',
};

export const AnnouncementTicker = ({ settings, lang, theme }: AnnouncementTickerProps) => {
  const [isPaused, setIsPaused] = useState(false);

  if (!settings || !settings.isActive) {
    return null;
  }

  // Extract text for current language
  const displayText = settings.text?.[lang] || '';
  
  if (!displayText.trim()) {
    return null;
  }

  const isNight = theme === 'night';
  const colorClass = isNight ? 'text-white' : (COLOR_MAP[settings.colorPreset] || COLOR_MAP.neem);

  return (
    <div 
      className="w-full overflow-hidden py-1 select-none relative z-10 -my-4"
      onPointerDown={() => setIsPaused(true)}
      onPointerUp={() => setIsPaused(false)}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="flex whitespace-nowrap overflow-hidden">
        <div 
          className={cn(
            "flex marquee-container",
            colorClass,
          )}
          style={{
            animationPlayState: isPaused ? 'paused' : 'running',
          }}
        >
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{displayText}</span>
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{displayText}</span>
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{displayText}</span>
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{displayText}</span>
        </div>
      </div>

      <style jsx>{`
        .marquee-container {
          animation: marquee-scroll 25s linear infinite;
        }
        @keyframes marquee-scroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
};
