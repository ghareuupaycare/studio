'use client';

import React, { useMemo, useState } from 'react';
import { Language, Theme } from '@/app/page';
import { cn, toEnglishDigits } from '@/lib/utils';
import { ChevronLeft, ArrowRight } from 'lucide-react';
import { Remedy } from '@/lib/remedy-data';
import { RemedyDetail } from './remedy-detail';
import { getStoredUser } from '@/lib/user-auth';
import { UserProfileOverlay } from './user-profile-overlay';

interface CategoryDetailViewProps {
  categoryId: string;
  lang: Language;
  theme: Theme;
  onBack: () => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  initialRemedyId?: string | null;
  initialIllnessId?: string | null;
  onSelectRemedyId?: (id: string | null) => void;
  onSelectIllnessId?: (id: string) => void;
  onLevelChange?: (level: 1 | 2 | 3) => void;
  allRemedies: Remedy[];
}

export const CategoryDetailView = ({ 
  categoryId, 
  lang, 
  theme, 
  onBack, 
  favorites, 
  onToggleFavorite,
  initialRemedyId,
  initialIllnessId,
  onSelectRemedyId,
  onSelectIllnessId,
  onLevelChange,
  allRemedies
}: CategoryDetailViewProps) => {
  const isHindi = lang === 'hi';
  const isNight = theme === 'night';
  const [isPromptOpen, setIsPromptOpen] = useState(false);

  const selectedIllnessId = initialIllnessId || (initialRemedyId ? allRemedies.find(r => r.id === initialRemedyId)?.illnessId : null) || null;
  
  const selectedRemedy = useMemo(() => {
    if (!initialRemedyId) return null;
    return allRemedies.find(r => r.id === initialRemedyId) || null;
  }, [initialRemedyId, allRemedies]);

  const handleToggleFavoriteWithPrompt = (id: string) => {
    onToggleFavorite(id);
    
    // Suggest registration on first favorite if not logged in
    const user = getStoredUser();
    const hasSeenPrompt = localStorage.getItem('gharelu_registration_prompt_shown');
    if (!user && !hasSeenPrompt) {
      setIsPromptOpen(true);
      localStorage.setItem('gharelu_registration_prompt_shown', 'true');
    }
  };

  const activeCategoryMeta = useMemo(() => {
    const meta: Record<string, any> = {
      fever_flu: {
        title: isHindi ? 'मौसमी बीमारियां' : 'Seasonal Fever & Flu',
        staticIllnesses: [
          { id: 'general-fever', title: isHindi ? '1. सामान्य बुखार' : '1. General Fever' },
          { id: 'common-cold', title: isHindi ? '2. नजला और जुकाम' : '2. Cold & Flu' },
          { id: 'cough', title: isHindi ? '3. सूखी एवं बलगम वाली खांसी' : '3. Cough' }
        ]
      }
    };
    return meta[categoryId];
  }, [categoryId, isHindi]);

  const illnessList = useMemo(() => {
    const illnesses: Record<string, string> = {};
    
    if (activeCategoryMeta?.staticIllnesses) {
      activeCategoryMeta.staticIllnesses.forEach((i: any) => {
        illnesses[i.id] = i.title;
      });
    }

    allRemedies
      .filter(r => r.categoryId === categoryId)
      .forEach(r => {
        if (!illnesses[r.illnessId]) {
          illnesses[r.illnessId] = r.diseaseName?.[lang] || r.name[lang];
        }
      });

    return Object.entries(illnesses).map(([id, title]) => ({ id, title }));
  }, [allRemedies, categoryId, lang, activeCategoryMeta]);

  const illnessRemedies = useMemo(() => {
    return allRemedies.filter(r => r.categoryId === categoryId && r.illnessId === selectedIllnessId);
  }, [allRemedies, selectedIllnessId, categoryId]);

  const currentTitle = useMemo(() => {
    if (selectedRemedy) return selectedRemedy.name[lang];
    if (selectedIllnessId) {
      const illness = illnessList.find(i => i.id === selectedIllnessId);
      return illness?.title || '';
    }
    if (activeCategoryMeta) return activeCategoryMeta.title;
    
    const firstRemedy = allRemedies.find(r => r.categoryId === categoryId);
    return firstRemedy?.mainCategory?.[lang] || categoryId;
  }, [selectedRemedy, selectedIllnessId, illnessList, activeCategoryMeta, lang, categoryId, allRemedies]);

  React.useEffect(() => {
    if (onLevelChange) {
      if (selectedRemedy) onLevelChange(3);
      else if (selectedIllnessId) onLevelChange(2);
      else onLevelChange(1);
    }
  }, [selectedRemedy, selectedIllnessId, onLevelChange]);

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 duration-500 pb-10 max-w-2xl mx-auto">
      <div className="flex items-center gap-4">
        <button 
          onClick={onBack}
          className={cn(
            "p-3 rounded-full transition-all active:scale-95 shadow-md cursor-pointer shrink-0",
            isNight ? "bg-white text-black" : "bg-[#14532D] text-white"
          )}
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h2 className={cn(
          "font-black font-headline leading-tight tracking-wide text-2xl",
          isNight ? "text-white" : "text-[#14532D]"
        )}>
          {toEnglishDigits(currentTitle)}
        </h2>
      </div>

      {!selectedRemedy && (
        <div className="px-1 -mt-2 animate-in fade-in duration-700">
          {!selectedIllnessId ? (
            <span className={cn(
              "text-[10px] sm:text-xs font-black uppercase tracking-[0.15em] opacity-60",
              isNight ? "text-white" : "text-[#14532D]"
            )}>
              {isHindi ? 'अपनी समस्या चुनें • बीमारियों की सूची' : 'Select your problem • List of conditions'}
            </span>
          ) : (
            <span className={cn(
              "text-[10px] sm:text-xs font-black uppercase tracking-[0.1em] opacity-60",
              isNight ? "text-white" : "text-[#14532D]"
            )}>
              {isHindi ? 'जो नुस्खा आपको पसंद आए और आसान लगे, वह आज़माना शुरू कर सकते हैं' : 'Try the remedy that you like and find easy to use'}
            </span>
          )}
        </div>
      )}

      {!selectedIllnessId ? (
        <div className="grid grid-cols-1 gap-3">
          {illnessList.map((illness) => (
            <div
              key={illness.id}
              onClick={() => {
                if (onSelectIllnessId) onSelectIllnessId(illness.id);
              }}
              className={cn(
                "group relative w-full p-5 sm:p-6 rounded-[2rem] border-[1.5px] transition-all duration-500 flex flex-row items-center justify-between text-left cursor-pointer shadow-lg active:scale-[0.98]",
                isNight 
                  ? "bg-black border-white/20 text-white" 
                  : "bg-[#FDFBF7] border-[#14532D] text-[#1E293B] hover:border-[#14532D]/80"
              )}
            >
              <div className="flex-1 pr-4">
                <h3 className={cn(
                  "text-[19px] sm:text-[21px] font-black leading-tight",
                  isNight ? "text-white" : "text-[#14532D]"
                )}>
                  {toEnglishDigits(illness.title)}
                </h3>
              </div>
              <div className={cn(
                "flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full transition-all shrink-0 shadow-md",
                isNight 
                  ? "bg-white text-black" 
                  : "bg-[#14532D] text-white"
              )}>
                <ArrowRight className="w-5 h-5 sm:w-6 h-6" />
              </div>
            </div>
          ))}
        </div>
      ) : !selectedRemedy ? (
        <div className="grid grid-cols-1 gap-3">
          {illnessRemedies.map((remedy) => (
            <div
              key={remedy.id}
              onClick={() => {
                if (onSelectRemedyId) onSelectRemedyId(remedy.id);
              }}
              className={cn(
                "group relative w-full p-5 sm:p-6 rounded-[2rem] border-[1.5px] transition-all duration-500 flex flex-row items-center justify-between text-left cursor-pointer shadow-lg active:scale-[0.98]",
                isNight 
                  ? "bg-black border-white/20 text-white" 
                  : "bg-[#FDFBF7] border-[#14532D] text-[#1E293B] hover:border-[#14532D]/80"
              )}
            >
              <div className="flex-1 pr-4">
                <h3 className={cn(
                  "text-[18px] sm:text-[20px] font-black leading-tight",
                  isNight ? "text-white" : "text-[#14532D]"
                )}>
                  {toEnglishDigits(remedy.name[lang])}
                </h3>
              </div>
              <div className={cn(
                "flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full transition-all shrink-0 shadow-md",
                isNight 
                  ? "bg-white text-black" 
                  : "bg-[#14532D] text-white"
              )}>
                <ArrowRight className="w-5 h-5 sm:w-6 h-6" />
              </div>
            </div>
          ))}
          {illnessRemedies.length === 0 && (
            <p className="text-center opacity-50 py-10 italic">
              {isHindi ? 'अभी कोई नुस्खा उपलब्ध नहीं है' : 'No recipes available yet'}
            </p>
          )}
        </div>
      ) : (
        <RemedyDetail 
          remedy={selectedRemedy} 
          theme={theme} 
          lang={lang} 
          isFavorite={favorites.includes(selectedRemedy.id)}
          onToggleFavorite={() => handleToggleFavoriteWithPrompt(selectedRemedy.id)}
        />
      )}

      <UserProfileOverlay 
        isOpen={isPromptOpen} 
        onClose={() => setIsPromptOpen(false)} 
        lang={lang} 
        theme={theme} 
        initialMode="prompt"
      />
    </div>
  );
};
