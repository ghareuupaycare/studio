'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { 
  Info, Mail, ShieldCheck, FileText, AlertTriangle, Save, ChevronDown, ChevronRight, Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { listenToLegalPages, saveLegalSection, DEFAULT_LEGAL_PAGES, LegalPageContent } from '@/lib/legal-manager';

interface AdminLegalManagerProps {
  db: any;
  isNight?: boolean;
}

const SECTIONS = [
  { id: 'about', title: 'हमारे बारे में (About Us)', icon: Info },
  { id: 'contact', title: 'हमसे संपर्क करें (Contact Us)', icon: Mail },
  { id: 'privacy', title: 'गोपनीयता नीति (Privacy Policy)', icon: ShieldCheck },
  { id: 'disclaimer', title: 'महत्वपूर्ण चेतावनी (Disclaimer)', icon: AlertTriangle },
  { id: 'terms', title: 'नियम एवं शर्तें (Terms & Conditions)', icon: FileText },
];

export const AdminLegalManager = ({ db, isNight = false }: AdminLegalManagerProps) => {
  const { toast } = useToast();
  const [overrides, setOverrides] = useState<Record<string, LegalPageContent>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState<LegalPageContent>({ hi: '', en: '' });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!db) return;
    return listenToLegalPages(db, (data) => {
      setOverrides(data);
    });
  }, [db]);

  const handleExpand = (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      const current = overrides[id] || DEFAULT_LEGAL_PAGES[id];
      setEditContent({ ...current });
    }
  };

  const handleSave = async (id: string) => {
    if (!db || isSaving) return;
    setIsSaving(true);
    try {
      await saveLegalSection(db, id, editContent);
      toast({ title: "सुरक्षित किया गया", description: "जानकारी सफलतापूर्वक अपडेट हो गई है।" });
      setExpandedId(null);
    } catch (e) {
      toast({ variant: 'destructive', title: "Error", description: "सेव करने में विफल।" });
    } finally {
      setIsSaving(false);
    }
  };

  const cardClass = cn(
    "p-6 md:p-8 rounded-[2.5rem] border-2 transition-all", 
    isNight ? "bg-zinc-900 border-white/10 text-white" : "bg-white border-primary/10 shadow-xl"
  );

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 duration-500 pb-20">
      <Card className={cardClass}>
        <div className={cn("text-2xl font-black font-headline mb-8 flex items-center gap-3", isNight ? "text-accent" : "text-primary")}>
          <FileText className="w-7 h-7" /> ऐप जानकारी व नीतियाँ
        </div>

        <div className="space-y-3">
          {SECTIONS.map((section) => {
            const isExpanded = expandedId === section.id;
            const Icon = section.icon;
            
            return (
              <div 
                key={section.id} 
                className={cn(
                  "border-2 rounded-[2rem] overflow-hidden transition-all duration-300",
                  isExpanded 
                    ? (isNight ? "border-accent/40 bg-zinc-950 shadow-2xl" : "border-accent/30 bg-accent/5 shadow-lg") 
                    : (isNight ? "border-white/5 bg-white/5 hover:border-white/20" : "border-primary/5 bg-white hover:border-primary/10 shadow-sm")
                )}
              >
                <button 
                  onClick={() => handleExpand(section.id)}
                  className="w-full p-5 flex items-center justify-between text-left group"
                >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "p-2 rounded-xl", 
                      isNight ? "bg-white/10 text-accent" : "bg-primary/5 text-primary"
                    )}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className={cn("font-bold text-[17px]", isNight ? "text-zinc-100" : "text-foreground")}>
                      {section.title}
                    </span>
                  </div>
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                    isExpanded ? "bg-accent text-white rotate-180" : "bg-primary/5 opacity-40 group-hover:opacity-100"
                  )}>
                    <ChevronDown className="w-5 h-5" />
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-6 border-t border-white/5 space-y-6 animate-in slide-in-from-top-4 duration-500">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label className="font-black uppercase tracking-widest text-[10px] opacity-60">Hindi Content</Label>
                        <Textarea 
                          value={editContent.hi} 
                          onChange={(e) => setEditContent(prev => ({ ...prev, hi: e.target.value }))}
                          className={cn("min-h-[150px] rounded-2xl", isNight ? "bg-zinc-900 border-white/10" : "")}
                        />
                      </div>
                      <div className="space-y-3">
                        <Label className="font-black uppercase tracking-widest text-[10px] opacity-60">English Content</Label>
                        <Textarea 
                          value={editContent.en} 
                          onChange={(e) => setEditContent(prev => ({ ...prev, en: e.target.value }))}
                          className={cn("min-h-[150px] rounded-2xl", isNight ? "bg-zinc-900 border-white/10" : "")}
                        />
                      </div>
                    </div>
                    <Button 
                      onClick={() => handleSave(section.id)}
                      disabled={isSaving}
                      className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl active:scale-95 transition-all"
                    >
                      {isSaving ? <Loader2 className="animate-spin mr-2" /> : <Save className="mr-2 w-5 h-5" />}
                      बदलाव सुरक्षित करें
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
