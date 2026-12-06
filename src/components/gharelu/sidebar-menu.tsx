'use client';

import React, { useState, useEffect } from 'react';
import { 
  Info, Mail, ShieldCheck, FileText, AlertTriangle, Lock, X 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { 
  SheetContent, SheetHeader, SheetTitle, SheetClose 
} from "@/components/ui/sheet";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from '@/lib/utils';
import { Language, Theme } from '@/app/page';
import { useRouter } from 'next/navigation';
import { PwaInstallItem } from './pwa-install-item';
import { useFirestore } from '@/firebase';
import { listenToLegalPages, DEFAULT_LEGAL_PAGES, LegalPagesData } from '@/lib/legal-manager';

interface SidebarMenuProps {
  lang: Language;
  theme: Theme;
}

export const SidebarMenu = ({ lang, theme }: SidebarMenuProps) => {
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';
  const router = useRouter();
  const db = useFirestore();
  const [overrides, setOverrides] = useState<LegalPagesData>({});

  useEffect(() => {
    if (!db) return;
    return listenToLegalPages(db, (data) => {
      setOverrides(data);
    });
  }, [db]);

  const legalPages = [
    { 
      id: 'about', 
      icon: <Info className="w-4 h-4" />, 
      title: isHindi ? 'हमारे बारे में' : 'About Us', 
      content: overrides.about?.[lang] || DEFAULT_LEGAL_PAGES.about[lang]
    },
    { 
      id: 'contact', 
      icon: <Mail className="w-4 h-4" />, 
      title: isHindi ? 'हमसे संपर्क करें' : 'Contact Us', 
      content: overrides.contact?.[lang] || DEFAULT_LEGAL_PAGES.contact[lang]
    },
    { 
      id: 'privacy', 
      icon: <ShieldCheck className="w-4 h-4" />, 
      title: isHindi ? 'गोपनीयता नीति' : 'Privacy Policy', 
      content: overrides.privacy?.[lang] || DEFAULT_LEGAL_PAGES.privacy[lang]
    },
    { 
      id: 'disclaimer', 
      icon: <AlertTriangle className="w-4 h-4" />, 
      title: isHindi ? 'महत्वपूर्ण चेतावनी' : 'Important Warning', 
      content: overrides.disclaimer?.[lang] || DEFAULT_LEGAL_PAGES.disclaimer[lang]
    },
    { 
      id: 'terms', 
      icon: <FileText className="w-4 h-4" />, 
      title: isHindi ? 'नियम एवं शर्तें' : 'Terms & Conditions', 
      content: overrides.terms?.[lang] || DEFAULT_LEGAL_PAGES.terms[lang]
    }
  ];

  const handleAdminLoginClick = () => {
    if (typeof window !== 'undefined') {
      window.history.back();
      setTimeout(() => {
        router.push('/admin-login');
      }, 150);
    }
  };

  return (
    <SheetContent 
      side="left" 
      className={cn(
        "w-[70vw] max-w-[70vw] h-full p-0 border-none transition-all duration-300 ease-in-out [&>button]:hidden rounded-none shadow-2xl", 
        isNight ? "bg-[#0a110d] text-white" : "bg-[#FDFBF7]"
      )}
    >
      <div className="flex flex-col h-full">
        <SheetHeader className={cn(
          "p-6 pt-10 pb-6 relative transition-colors shrink-0", 
          isNight ? "bg-black border-b border-white/10" : "bg-[#14532D]"
        )}>
          <div className="absolute top-4 right-6">
            <SheetClose asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="rounded-full hover:bg-white/10 text-accent transition-all active:scale-90 h-10 w-10"
              >
                <X className="w-8 h-8 stroke-[3]" />
              </Button>
            </SheetClose>
          </div>
          <SheetTitle className="text-xl font-headline font-black text-white text-left">
            {isHindi ? 'घरेलू उपाय केयर' : 'Gharelu Upay Care'}
          </SheetTitle>
          <p className="text-white/60 text-xs mt-1 text-left font-medium">
            {isHindi ? 'परंपरा, स्वास्थ्य और सुरक्षा' : 'Tradition, Health & Safety'}
          </p>
        </SheetHeader>
        
        <ScrollArea className="flex-1 bg-transparent">
          <div className="p-5 max-w-full mx-auto w-full space-y-3">
            <Accordion type="single" collapsible className="w-full space-y-3">
              {legalPages.map((page) => (
                <AccordionItem key={page.id} value={page.id} className="border-none">
                  <AccordionTrigger className={cn(
                    "hover:no-underline py-4 px-4 rounded-2xl transition-all text-left",
                    isNight ? "bg-white/5" : "bg-white border border-primary/5"
                  )}>
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "p-2 rounded-xl", 
                        isNight ? "bg-white/10 text-accent" : "bg-primary/5 text-primary"
                      )}>
                        {page.icon}
                      </div>
                      <span className={cn("font-bold text-[15px]", isNight ? "text-zinc-100" : "text-foreground")}>
                        {page.title}
                      </span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className={cn(
                    "px-5 py-4 leading-relaxed text-[15px] font-medium transition-all duration-300 animate-in fade-in slide-in-from-top-2",
                    isNight ? "text-zinc-300" : "text-muted-foreground"
                  )}>
                    {page.content}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            
            <div className="pt-4 px-4">
               <PwaInstallItem isNight={isNight} isHindi={isHindi} />
            </div>

            <div className="px-4">
              <Button 
                variant="ghost" 
                className={cn(
                  "w-full h-14 justify-start gap-4 rounded-2xl font-black text-sm uppercase tracking-widest border transition-all active:scale-95",
                  isNight ? "bg-white/5 border-white/10 text-white" : "bg-white border-primary/10 text-primary hover:bg-primary/5"
                )}
                onClick={handleAdminLoginClick}
              >
                <Lock className="w-5 h-5 text-accent" /> {isHindi ? 'एडमिन लॉगिन' : 'Admin Login'}
              </Button>
            </div>
          </div>
        </ScrollArea>
      </div>
    </SheetContent>
  );
};
