'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { 
  ShoppingBag, Search, ChevronDown, ChevronRight, Plus, Trash2, Save, X, Info
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { listenToAllAffiliateLinks, saveAffiliateLinks, AffiliateItem, AffiliateData } from '@/lib/affiliate-manager';
import { useToast } from '@/hooks/use-toast';

interface AdminAffiliateManagerProps {
  allRemedies: any[];
  db: any;
  isNight?: boolean;
}

/**
 * Admin Manager for Affiliate Ingredients Links.
 * Features: Unlinked/Linked sections, Independent search, Live Highlighter, Accordion edit.
 */
export const AdminAffiliateManager = ({ allRemedies, db, isNight = false }: AdminAffiliateManagerProps) => {
  const { toast } = useToast();
  const [affiliateData, setAffiliateData] = useState<Record<string, AffiliateData>>({});
  const [searchUnlinked, setSearchUnlinked] = useState('');
  const [searchLinked, setSearchLinked] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editItems, setEditItems] = useState<AffiliateItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!db) return;
    return listenToAllAffiliateLinks(db, (data) => {
      setAffiliateData(data);
    });
  }, [db]);

  const { unlinked, linked } = useMemo(() => {
    const u: any[] = [];
    const l: any[] = [];
    allRemedies.forEach(r => {
      if (affiliateData[r.id] && affiliateData[r.id].items && affiliateData[r.id].items.length > 0) {
        l.push(r);
      } else {
        u.push(r);
      }
    });
    return { unlinked: u, linked: l };
  }, [allRemedies, affiliateData]);

  const filteredUnlinked = useMemo(() => {
    if (!searchUnlinked.trim()) return unlinked;
    const q = searchUnlinked.toLowerCase();
    return unlinked.filter(r => 
      (r.name?.hi || '').toLowerCase().includes(q) || 
      (r.name?.en || '').toLowerCase().includes(q)
    );
  }, [unlinked, searchUnlinked]);

  const filteredLinked = useMemo(() => {
    if (!searchLinked.trim()) return linked;
    const q = searchLinked.toLowerCase();
    return linked.filter(r => 
      (r.name?.hi || '').toLowerCase().includes(q) || 
      (r.name?.en || '').toLowerCase().includes(q)
    );
  }, [linked, searchLinked]);

  const handleExpand = (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      setEditItems([]);
    } else {
      setExpandedId(id);
      const existing = affiliateData[id]?.items || [];
      setEditItems(existing.length > 0 ? JSON.parse(JSON.stringify(existing)) : [{ nameHi: '', nameEn: '', url: '' }]);
    }
  };

  const handleAddItem = () => {
    setEditItems([...editItems, { nameHi: '', nameEn: '', url: '' }]);
  };

  const handleRemoveItem = (idx: number) => {
    setEditItems(editItems.filter((_, i) => i !== idx));
  };

  const handleUpdateItem = (idx: number, field: keyof AffiliateItem, val: string) => {
    const newItems = [...editItems];
    newItems[idx][field] = val;
    setEditItems(newItems);
  };

  const handleSave = async (id: string) => {
    if (!db || isSaving) return;
    setIsSaving(true);
    try {
      const cleanItems = editItems.filter(i => i.nameHi.trim() && i.url.trim());
      for (const item of cleanItems) {
        if (!item.url.startsWith('http')) {
          toast({ variant: 'destructive', title: "URL Error", description: `"${item.nameHi}" का लिंक http/https से शुरू होना चाहिए।` });
          setIsSaving(false);
          return;
        }
      }
      await saveAffiliateLinks(db, id, cleanItems);
      toast({ title: "सुरक्षित किया गया", description: "एफिलिएट लिंक अपडेट हो गए हैं।" });
      setExpandedId(null);
      setEditItems([]);
    } catch (e) {
      toast({ variant: 'destructive', title: "Error", description: "सेव करने में विफल।" });
    } finally {
      setIsSaving(false);
    }
  };

  const highlightText = (text: string, query: string) => {
    if (!query.trim() || !text) return text || '';
    const parts = text.split(new RegExp(`(${query})`, 'gi'));
    return (
      <>
        {parts.map((part, i) => 
          part.toLowerCase() === query.toLowerCase() 
            ? <mark key={i} className="bg-amber-400 text-black rounded px-0.5 font-bold shadow-sm">{part}</mark> 
            : part
        )}
      </>
    );
  };

  const cardClass = cn("p-6 md:p-8 rounded-[2.5rem] border-2 transition-all", isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/10 shadow-xl");
  const sectionHeaderClass = cn("text-xl font-black font-headline mb-6 flex items-center gap-3", isNight ? "text-accent" : "text-primary");

  return (
    <div className="space-y-12 animate-in slide-in-from-right-4 duration-500 pb-20">
      {/* 1. Unlinked Section */}
      <Card className={cardClass}>
        <div className={sectionHeaderClass}>
          <X className="w-6 h-6 text-red-500" /> 
          बिना लिंक वाले नुस्खे ({unlinked.length})
        </div>
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" />
          <Input 
            placeholder="नुस्खा खोजें (Unlinked)..." 
            className={cn("pl-12 h-14 rounded-2xl font-bold", isNight ? "bg-zinc-900 border-white/10" : "bg-muted/30")} 
            value={searchUnlinked}
            onChange={(e) => setSearchUnlinked(e.target.value)}
          />
        </div>
        <div className="space-y-3">
          {filteredUnlinked.map(r => (
            <RemedyAccordion 
              key={r.id}
              remedy={r}
              isNight={isNight}
              isExpanded={expandedId === r.id}
              onToggle={() => handleExpand(r.id)}
              highlightQuery={searchUnlinked}
              editItems={editItems}
              onAddItem={handleAddItem}
              onRemoveItem={handleRemoveItem}
              onUpdateItem={handleUpdateItem}
              onSave={() => handleSave(r.id)}
              highlightText={highlightText}
              isSaving={isSaving}
            />
          ))}
          {filteredUnlinked.length === 0 && <p className="text-center opacity-30 py-10 italic">कोई नुस्खा नहीं मिला</p>}
        </div>
      </Card>

      {/* 2. Linked Section */}
      <Card className={cardClass}>
        <div className={sectionHeaderClass}>
          <ShoppingBag className="w-6 h-6 text-emerald-500" /> 
          लिंक लगे हुए नुस्खे ({linked.length})
        </div>
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" />
          <Input 
            placeholder="नुस्खा खोजें (Linked)..." 
            className={cn("pl-12 h-14 rounded-2xl font-bold", isNight ? "bg-zinc-900 border-white/10" : "bg-muted/30")} 
            value={searchLinked}
            onChange={(e) => setSearchLinked(e.target.value)}
          />
        </div>
        <div className="space-y-3">
          {filteredLinked.map(r => (
            <RemedyAccordion 
              key={r.id}
              remedy={r}
              isNight={isNight}
              isExpanded={expandedId === r.id}
              onToggle={() => handleExpand(r.id)}
              highlightQuery={searchLinked}
              editItems={editItems}
              onAddItem={handleAddItem}
              onRemoveItem={handleRemoveItem}
              onUpdateItem={handleUpdateItem}
              onSave={() => handleSave(r.id)}
              highlightText={highlightText}
              isSaving={isSaving}
            />
          ))}
          {filteredLinked.length === 0 && <p className="text-center opacity-30 py-10 italic">कोई लिंक लगा नुस्खा नहीं मिला</p>}
        </div>
      </Card>
    </div>
  );
};

const RemedyAccordion = ({ 
  remedy, isNight, isExpanded, onToggle, highlightQuery, 
  editItems, onAddItem, onRemoveItem, onUpdateItem, onSave, highlightText, isSaving 
}: any) => {
  const ingredients = remedy.ingredients?.hi || [];

  return (
    <div className={cn(
      "border-2 rounded-[2rem] overflow-hidden transition-all duration-300",
      isExpanded 
        ? (isNight ? "border-accent/40 bg-zinc-900 shadow-2xl" : "border-accent/30 bg-accent/5 shadow-lg") 
        : (isNight ? "border-white/5 bg-white/5 hover:border-white/20" : "border-primary/5 bg-white hover:border-primary/10 shadow-sm")
    )}>
      <button 
        onClick={onToggle}
        className="w-full p-5 flex items-center justify-between text-left group"
      >
        <div className="flex-1 min-w-0">
          <span className={cn("font-bold text-[17px] leading-tight", isNight ? "text-zinc-100" : "text-primary")}>
            {highlightText(remedy.name?.hi, highlightQuery)}
          </span>
          <p className="text-[10px] opacity-40 uppercase font-black tracking-widest mt-1">ID: {remedy.id}</p>
        </div>
        <div className={cn(
          "w-10 h-10 rounded-full flex items-center justify-center transition-all",
          isExpanded ? "bg-accent text-white rotate-180" : "bg-primary/5 opacity-40 group-hover:opacity-100"
        )}>
          <ChevronDown className="w-5 h-5" />
        </div>
      </button>

      {isExpanded && (
        <div className="p-6 border-t border-white/5 space-y-8 animate-in slide-in-from-top-4 duration-500">
          {/* Read-only Required Ingredients list */}
          <div className={cn("p-5 rounded-2xl border border-dashed", isNight ? "bg-black/40 border-white/10" : "bg-white border-primary/10")}>
            <div className="flex items-center gap-2 mb-3 opacity-60 text-[11px] font-black uppercase tracking-[0.2em]">
              <Info className="w-4 h-4 text-accent" /> नुस्खे की मूल सामग्री (Required Ingredients)
            </div>
            <div className="flex flex-wrap gap-2">
              {ingredients.length > 0 ? ingredients.map((ing: string, i: number) => (
                <span key={i} className={cn("px-4 py-1.5 rounded-full text-xs font-bold shadow-sm", isNight ? "bg-white/10 text-zinc-300" : "bg-white text-primary border border-primary/5")}>
                  {ing}
                </span>
              )) : <span className="text-xs italic opacity-40">सामग्री उपलब्ध नहीं है</span>}
            </div>
          </div>

          {/* Editable Links Rows */}
          <div className="space-y-5">
            <Label className={cn("text-xs font-black uppercase tracking-[0.2em] opacity-60", isNight ? "text-accent" : "text-primary")}>
              खरीदने के लिए लिंक जोड़ें (Affiliate Links)
            </Label>
            
            <div className="grid gap-4">
              {editItems.map((item: any, idx: number) => (
                <div key={idx} className={cn("p-5 rounded-2xl border-2 space-y-4 relative group/item", isNight ? "bg-white/5 border-white/5" : "bg-white border-primary/5 shadow-sm")}>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => onRemoveItem(idx)}
                    className="absolute top-2 right-2 h-8 w-8 text-destructive hover:bg-destructive/10 rounded-full opacity-0 group-hover/item:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-[10px] uppercase font-black opacity-40">नाम (Hindi)</Label>
                      <Input 
                        placeholder="उदा: शुद्ध शहद" 
                        value={item.nameHi} 
                        onChange={(e) => onUpdateItem(idx, 'nameHi', e.target.value)}
                        className={cn("h-11 rounded-xl font-bold", isNight ? "bg-zinc-900 border-white/5" : "")}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[10px] uppercase font-black opacity-40">Name (English)</Label>
                      <Input 
                        placeholder="e.g. Pure Honey" 
                        value={item.nameEn} 
                        onChange={(e) => onUpdateItem(idx, 'nameEn', e.target.value)}
                        className={cn("h-11 rounded-xl font-bold", isNight ? "bg-zinc-900 border-white/5" : "")}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-1.5">
                    <Label className="text-[10px] uppercase font-black opacity-40">Affiliate URL (Amazon, etc.)</Label>
                    <Input 
                      placeholder="https://www.amazon.in/dp/..." 
                      value={item.url} 
                      onChange={(e) => onUpdateItem(idx, 'url', e.target.value)}
                      className={cn("h-11 rounded-xl font-bold", isNight ? "bg-zinc-900 border-white/5 text-emerald-400" : "text-emerald-700")}
                    />
                  </div>
                </div>
              ))}
            </div>
            
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button 
                onClick={onAddItem} 
                variant="outline" 
                className={cn("flex-1 h-14 rounded-2xl border-dashed border-2 font-black uppercase tracking-widest", isNight ? "border-white/10" : "")}
              >
                <Plus className="w-5 h-5 mr-2 text-accent" /> नया लिंक जोड़ें
              </Button>
              <Button 
                onClick={onSave} 
                disabled={isSaving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white h-14 px-10 rounded-2xl font-black uppercase tracking-widest shadow-xl active:scale-95 transition-all"
              >
                {isSaving ? <X className="animate-spin" /> : <><Save className="w-5 h-5 mr-2" /> बदलाव सेव करें</>}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
