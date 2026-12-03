'use client';

import React, { useState, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { listenToAnnouncement, COLOR_PRESETS, AnnouncementSettings } from '@/lib/announcement-manager';
import { cn } from '@/lib/utils';
import { Theme } from '@/app/page';

interface AnnouncementTickerProps {
  theme: Theme;
}

export const AnnouncementTicker = ({ theme }: AnnouncementTickerProps) => {
  const db = useFirestore();
  const [settings, setSettings] = useState<AnnouncementSettings | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!db) return;
    return listenToAnnouncement(db, (data) => {
      setSettings(data);
    });
  }, [db]);

  if (!settings || !settings.isActive || !settings.text?.trim()) {
    return null;
  }

  const isNight = theme === 'night';
  const colorData = COLOR_PRESETS[settings.colorPreset] || COLOR_PRESETS.neem;
  const textColorClass = isNight ? 'text-white' : colorData.twClass;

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
            textColorClass,
          )}
          style={{
            animationPlayState: isPaused ? 'paused' : 'running',
          }}
        >
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{settings.text}</span>
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{settings.text}</span>
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{settings.text}</span>
          <span className="px-12 font-black text-[16px] tracking-wide whitespace-nowrap">{settings.text}</span>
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
