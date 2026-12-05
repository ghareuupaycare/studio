'use client';

import React, { useEffect, useState } from 'react';
import { ShoppingBag, ExternalLink } from 'lucide-react';
import { cn, toEnglishDigits } from '@/lib/utils';
import { Language, Theme } from '@/app/page';
import { getAffiliateLinks, AffiliateItem } from '@/lib/affiliate-manager';
import { Button } from '@/components/ui/button';

interface AffiliateLinksViewProps {
  remedyId: string;
  db: any;
  lang: Language;
  theme: Theme;
}

/**
 * AffiliateLinksView - An 'invisible box' component.
 * Renders only if affiliate links exist for the current remedy.
 */
export const AffiliateLinksView = ({ remedyId, db, lang, theme }: AffiliateLinksViewProps) => {
  const [items, setItems] = useState<AffiliateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';

  useEffect(() => {
    let mounted = true;
    const fetchLinks = async () => {
      if (!db || !remedyId) return;
      try {
        const data = await getAffiliateLinks(db, remedyId);
        if (mounted) {
          setItems(data?.items || []);
          setLoading(false);
        }
      } catch (e) {
        if (mounted) setLoading(false);
      }
    };
    fetchLinks();
    return () => { mounted = false; };
  }, [db, remedyId]);

  if (loading || items.length === 0) return null;

  return (
    <div className={cn(
      "mt-8 mb-8 p-6 rounded-[2.5rem] border-2 shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-700",
      isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/5"
    )}>
      <div className="flex items-center gap-3 mb-2">
        <ShoppingBag className="w-5 h-5 text-accent" />
        <h3 className={cn("text-lg font-black font-headline", isNight ? "text-accent" : "text-primary")}>
          {isHindi ? 'आपकी आवश्यक सामग्री' : 'Your Essential Ingredients'}
        </h3>
      </div>
      
      <p className={cn(
        "text-[13px] mb-6 font-bold leading-tight opacity-70",
        isNight ? "text-zinc-400" : "text-muted-foreground"
      )}>
        {isHindi 
          ? 'आप चाहें तो यह सामग्री अपने पास की पंसारी की दुकान या घर में उपलब्ध चीज़ों से भी ले सकते हैं।' 
          : 'If you prefer, you can also get these items from a local store or use what you already have at home.'}
      </p>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div 
            key={idx} 
            className={cn(
              "flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border transition-all",
              isNight ? "bg-white/5 border-white/5" : "bg-primary/5 border-primary/5 hover:border-accent/40"
            )}
          >
            <span className="text-[15px] font-bold leading-tight flex-1">
              {toEnglishDigits(isHindi ? item.nameHi : item.nameEn)}
            </span>
            <Button 
              asChild 
              size="sm"
              className="bg-accent hover:bg-accent/90 text-white font-black text-[11px] uppercase tracking-widest rounded-xl shadow-md shrink-0 sm:w-auto w-full h-10 px-6 active:scale-95 transition-transform"
            >
              <a href={item.url} target="_blank" rel="noopener noreferrer">
                {isHindi ? 'देखें / खरीदें' : 'View / Buy'} <ExternalLink className="w-3.5 h-3.5 ml-2" />
              </a>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
};
