'use client';

import React, { useState } from 'react';
import { Menu, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Language, Theme } from '@/app/page';
import { cn } from '@/lib/utils';
import { Sheet } from "@/components/ui/sheet";
import { SidebarMenu } from './sidebar-menu';
import { HeaderActions } from './header-actions';
import { SearchOverlay } from './search-overlay';
import { Remedy } from '@/lib/remedy-data';
import { UserProfileOverlay } from './user-profile-overlay';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface TopBarProps {
  lang: Language;
  theme: Theme;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSelectRemedy?: (remedyId: string, categoryId: string) => void;
  onOpenFavorites?: () => void;
  onOpenNotifications?: () => void;
  onOpenSidebar?: () => void;
  isSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  hasFavorites?: boolean;
  hasNotifications?: boolean;
  allRemedies: Remedy[];
  onOpenSearch?: () => void;
  isSearchOpen?: boolean;
  onCloseSearch?: () => void;
}

export const TopBar = ({ 
  lang, 
  theme, 
  onToggleLanguage, 
  onToggleTheme, 
  onSelectRemedy, 
  onOpenFavorites,
  onOpenNotifications,
  onOpenSidebar,
  isSidebarOpen,
  onSidebarOpenChange,
  hasFavorites,
  hasNotifications,
  allRemedies,
  onOpenSearch,
  isSearchOpen = false,
  onCloseSearch
}: TopBarProps) => {
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <header className={cn(
      "fixed top-0 left-0 right-0 z-[60] w-full h-14 flex items-center px-4 sm:px-6 shadow-lg transition-all duration-500",
      isNight ? "bg-black/95 backdrop-blur-md border-b border-white/20" : "bg-[#14532D]/95 backdrop-blur-md border-b border-white/10"
    )}>
      <div className="flex items-center gap-1 sm:gap-4 flex-1 min-w-0">
        <Sheet open={isSidebarOpen} onOpenChange={onSidebarOpenChange}>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onOpenSidebar}
            className="text-white/90 hover:bg-white/5 h-10 w-10 p-0 rounded-full"
          >
            <Menu className="w-6 h-6" />
          </Button>
          <SidebarMenu lang={lang} theme={theme} />
        </Sheet>
        <h1 className="text-lg font-bold text-[#FDFBF7] truncate">
          {isHindi ? 'घरेलू उपाय केयर' : 'Gharelu Upay Care'}
        </h1>
      </div>
      
      <div className="flex items-center gap-0.5 sm:gap-1">
        <HeaderActions 
          lang={lang}
          theme={theme}
          onToggleLanguage={onToggleLanguage}
          onToggleTheme={onToggleTheme}
          onOpenFavorites={onOpenFavorites || (() => {})}
          onOpenNotifications={onOpenNotifications || (() => {})}
          hasFavorites={!!hasFavorites}
          hasNotifications={!!hasNotifications}
        />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsProfileOpen(true)}
                className="text-white/90 hover:bg-white/10 hover:text-accent h-10 w-10 p-0 rounded-full active:scale-90 transition-all"
              >
                <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center border border-white/20">
                  <User className="w-4 h-4" />
                </div>
              </Button>
            </TooltipTrigger>
            <TooltipContent className="bg-accent text-white border-none font-bold text-xs rounded-lg">
              <p>{isHindi ? 'मेरी प्रोफाइल' : 'My Profile'}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <SearchOverlay 
        isOpen={isSearchOpen} 
        onClose={onCloseSearch || (() => {})} 
        lang={lang} 
        theme={theme} 
        onSelectRemedy={(rId, cId) => onSelectRemedy?.(rId, cId)} 
        allRemedies={allRemedies}
      />

      <UserProfileOverlay 
        isOpen={isProfileOpen} 
        onClose={() => setIsProfileOpen(false)} 
        lang={lang} 
        theme={theme} 
      />
    </header>
  );
};
