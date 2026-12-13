'use client';

import React, { useState, useEffect } from 'react';
import { Home, Search, Share2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Language, Theme } from '@/app/page';

interface BottomNavProps {
  lang: Language;
  theme: Theme;
  currentView: 'home' | 'details' | 'posts' | string;
  onViewChange: (view: 'home' | 'posts') => void;
  onOpenSearch?: () => void;
  enableScrollHide?: boolean;
}

export const BottomNav = ({ lang, theme, currentView, onViewChange, onOpenSearch, enableScrollHide = false }: BottomNavProps) => {
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';

  useEffect(() => {
    if (!enableScrollHide) {
      setIsVisible(true);
      return;
    }

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY && currentScrollY > 80) setIsVisible(false);
      else setIsVisible(true);
      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY, enableScrollHide]);

  const handleShareWebsite = () => {
    const title = isHindi ? 'घरेलू उपाय केयर (Gharelu Upay Care)' : 'Gharelu Upay Care';
    const message = `🌿 *${title}* 🌿\nआयुर्वेदिक घरेलू उपचार और प्रामाणिक नुस्खों के लिए हमारी वेबसाइट पर जाएँ:\nhttps://ghareluupaycare.vercel.app/`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  // FIX: Unified golden styling for all nav items
  const navItemClass = (isActive: boolean) => cn(
    "flex flex-col items-center justify-center gap-1 transition-all duration-200 outline-none cursor-pointer active:scale-90 w-1/4 h-full",
    isActive ? "text-accent" : "text-white/60 hover:text-white"
  );

  const iconContainerClass = (isActive: boolean) => cn(
    "p-1.5 rounded-xl transition-all duration-200",
    isActive ? "bg-accent/20" : "hover:bg-white/5"
  );

  return (
    <nav className={cn(
      "fixed bottom-0 left-0 right-0 z-50 h-16 w-full flex items-center justify-around border-t transition-all duration-300 shadow-[0_-10px_30px_rgba(0,0,0,0.15)]",
      isNight ? "bg-black/95 backdrop-blur-md border-white/20" : "bg-[#14532D]/95 backdrop-blur-md border-white/10",
      isVisible ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
    )}>
      {/* Home */}
      <button onClick={() => onViewChange('home')} className={navItemClass(currentView === 'home')}>
        <div className={iconContainerClass(currentView === 'home')}><Home className="w-6 h-6" /></div>
        <span className="text-[10px] font-black uppercase tracking-widest">{isHindi ? 'होम' : 'Home'}</span>
      </button>

      {/* Search - Unified Styling */}
      <button onClick={onOpenSearch} className={navItemClass(false)}>
        <div className={iconContainerClass(false)}><Search className="w-6 h-6" /></div>
        <span className="text-[10px] font-black uppercase tracking-widest">{isHindi ? 'खोजें' : 'Search'}</span>
      </button>

      {/* Post (+) - Unified Styling */}
      <button onClick={() => onViewChange('posts')} className={navItemClass(currentView === 'posts')}>
        <div className={iconContainerClass(currentView === 'posts')}><Plus className="w-7 h-7 stroke-[3]" /></div>
        <span className="text-[10px] font-black uppercase tracking-widest">{isHindi ? 'पोस्ट' : 'Posts'}</span>
      </button>

      {/* Share - Unified Styling */}
      <button onClick={handleShareWebsite} className={navItemClass(false)}>
        <div className={iconContainerClass(false)}><Share2 className="w-6 h-6" /></div>
        <span className="text-[10px] font-black uppercase tracking-widest">{isHindi ? 'शेयर' : 'Share'}</span>
      </button>
    </nav>
  );
};
