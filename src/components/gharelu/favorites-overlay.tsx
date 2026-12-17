'use client';

import React, { useMemo, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { Heart, X, ChevronRight, HeartOff, MessageSquare } from 'lucide-react';
import { Remedy } from '@/lib/remedy-data';
import { Language, Theme } from '@/app/page';
import { cn, toEnglishDigits } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Post } from '@/lib/post-manager';

interface FavoritesOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme: Theme;
  favorites: string[];
  onSelectRemedy: (remedyId: string, categoryId: string) => void;
  allRemedies: Remedy[];
  allPosts: Post[];
  onToggleFavorite?: (id: string) => void;
}

export const FavoritesOverlay = ({ 
  isOpen, 
  onClose, 
  lang, 
  theme, 
  favorites, 
  onSelectRemedy, 
  allRemedies,
  allPosts = [],
  onToggleFavorite
}: FavoritesOverlayProps) => {
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';

  // Live Filtering and Stale Cleanup
  useEffect(() => {
    if (!isOpen || allPosts.length === 0) return;
    
    // Check for social posts that no longer exist in the database (actually deleted)
    const staleIds = favorites.filter(id => {
      if (id.startsWith('post:')) {
        const postId = id.split(':')[1];
        // If we have some posts loaded, and this specific ID is missing, it's potentially stale
        // We only cleanup if the data is definitely absent from the server's snapshot
        return !allPosts.some(p => p.id === postId);
      }
      return false;
    });

    // Cleanup local state if found stale items
    if (staleIds.length > 0 && onToggleFavorite) {
      staleIds.forEach(id => onToggleFavorite(id));
    }
  }, [isOpen, allPosts, favorites, onToggleFavorite]);

  const favoriteRemedies = useMemo(() => {
    return allRemedies.filter(r => favorites.includes(r.id));
  }, [favorites, allRemedies]);

  const validFavoritePosts = useMemo(() => {
    return allPosts.filter(p => favorites.includes(`post:${p.id}`));
  }, [favorites, allPosts]);

  const handleResultClick = (remedy: Remedy) => {
    const categoryId = remedy.categoryId || 'fever_flu';
    onSelectRemedy(remedy.id, categoryId);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className={cn(
          "fixed top-0 left-0 translate-x-0 translate-y-0 w-full h-[80vh] max-w-none p-0 border-none flex flex-col rounded-none shadow-2xl z-[100] outline-none transition-all duration-300 ease-in-out [&>button]:hidden",
          isNight ? "bg-[#0a110d] text-white" : "bg-[#FDFBF7] text-foreground"
        )}
      >
        <DialogDescription className="sr-only">
          View your saved favorite home remedies and social posts for quick access.
        </DialogDescription>
        <div className={cn(
          "shrink-0 p-6 pt-10 pb-6 relative",
          isNight ? "bg-black/80 border-b border-white/10" : "bg-[#14532D] border-b border-white/10"
        )}>
          <div className="absolute top-4 right-6">
            <DialogClose asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="rounded-full hover:bg-white/10 text-accent transition-all active:scale-90 h-10 w-10"
              >
                <X className="w-8 h-8 stroke-[3]" />
              </Button>
            </DialogClose>
          </div>

          <div className="flex items-center gap-3">
            <Heart className="w-6 h-6 text-accent fill-current" />
            <DialogTitle className="text-white text-xl font-headline font-black">
              {isHindi ? 'पसंदीदा' : 'Favorites'}
            </DialogTitle>
          </div>
          <p className="text-white/60 text-xs mt-1 font-medium">
            {isHindi ? 'आपके द्वारा सहेजे गए नुस्खे और पोस्ट' : 'Your saved remedies and posts'}
          </p>
        </div>

        <ScrollArea className="flex-1 w-full bg-transparent">
          <div className="p-4 max-w-2xl mx-auto w-full pb-10 space-y-6">
            
            {/* Remedies Section */}
            {favoriteRemedies.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-[11px] font-black uppercase tracking-widest opacity-40 ml-1">
                  {isHindi ? 'आयुर्वेदिक नुस्खे' : 'Ayurvedic Remedies'}
                </h3>
                {favoriteRemedies.map((remedy) => (
                  <button 
                    key={remedy.id} 
                    onClick={() => handleResultClick(remedy)} 
                    className={cn(
                      "w-full p-5 rounded-2xl border flex items-center gap-5 text-left transition-all active:scale-[0.98] group shadow-sm",
                      isNight ? "bg-white/5 border-white/5" : "bg-white border-primary/5 hover:border-accent/40"
                    )}
                  >
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg shrink-0",
                      isNight ? "bg-white/5 text-accent" : "bg-accent/10 text-accent"
                    )}>
                      {toEnglishDigits(remedy.serialNumber === "Live" ? "★" : remedy.serialNumber)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-lg leading-tight line-clamp-2 whitespace-normal pr-2">
                        {toEnglishDigits(remedy.name[lang])}
                      </h4>
                    </div>
                    <ChevronRight className="w-5 h-5 opacity-30 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Posts Section */}
            {validFavoritePosts.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-[11px] font-black uppercase tracking-widest opacity-40 ml-1">
                  {isHindi ? 'सोशल पोस्ट' : 'Social Posts'}
                </h3>
                {validFavoritePosts.map((post) => (
                  <button 
                    key={post.id} 
                    onClick={() => onSelectRemedy(`post:${post.id}`, 'posts')} 
                    className={cn(
                      "w-full p-5 rounded-2xl border flex items-center gap-5 text-left transition-all active:scale-[0.98] group shadow-sm",
                      isNight ? "bg-white/5 border-white/5" : "bg-white border-primary/5 hover:border-accent/40"
                    )}
                  >
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                      isNight ? "bg-white/5 text-emerald-400" : "bg-emerald-50 text-emerald-600"
                    )}>
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-lg leading-tight line-clamp-2 whitespace-normal pr-2">
                        {isHindi ? 'सोशल पोस्ट' : 'Social Post'}
                      </h4>
                      <p className="text-[13px] opacity-60 font-medium line-clamp-1 mt-1 italic">
                        {post.text}
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 opacity-30 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {favoriteRemedies.length === 0 && validFavoritePosts.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 opacity-30 text-center space-y-4">
                <HeartOff className="w-16 h-16" />
                <div className="space-y-1">
                  <p className="font-black text-lg">
                    {isHindi ? 'अभी कोई पसंदीदा नहीं है' : 'No favorites yet'}
                  </p>
                  <p className="text-xs">
                    {isHindi ? 'नुस्खों और पोस्ट को सहेजने के लिए दिल (Heart) आइकन पर क्लिक करें।' : 'Click the heart icon to save remedies and posts.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
