'use client';

import React, { useState, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Eye, Plus, Minus, Save, X, Layout } from 'lucide-react';
import { cn } from '@/lib/utils';
import { setManualViewCount } from '@/lib/views-manager';
import { useToast } from '@/hooks/use-toast';

interface AdminViewsManagerProps {
  recipes: any[];
  stats: Record<string, any>;
  db: any;
  isNight?: boolean;
}

/**
 * Modern View Count Editor Component.
 * Features: Total count summary, Search, Wrap titles, Inline stepper adjustment.
 */
export const AdminViewsManager = ({ recipes, stats, db, isNight = false }: AdminViewsManagerProps) => {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempValue, setTempValue] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);

  const totalViews = useMemo(() => {
    return Object.values(stats).reduce((acc: number, curr: any) => acc + (curr.viewCount || 0), 0);
  }, [stats]);

  const filteredRecipes = useMemo(() => {
    if (!search.trim()) return recipes;
    const q = search.toLowerCase();
    return recipes.filter((r: any) => 
      (r.remedyTitle?.hi || '').toLowerCase().includes(q) || 
      (r.remedyTitle?.en || '').toLowerCase().includes(q)
    );
  }, [recipes, search]);

  const handleOpenEdit = (id: string, currentVal: number) => {
    setEditingId(id);
    setTempValue(currentVal);
  };

  const handleSave = async (id: string) => {
    if (!db || isSaving) return;
    setIsSaving(true);
    try {
      await setManualViewCount(db, id, tempValue);
      toast({ title: "Views Updated", description: "संख्या अपडेट कर दी गई है।" });
      setEditingId(null);
    } catch (e) {
      toast({ variant: 'destructive', title: "Error", description: "अपडेट करने में विफल।" });
    } finally {
      setIsSaving(false);
    }
  };

  const cardClass = cn(
    "p-6 md:p-8 rounded-[2.5rem] border-2 transition-all", 
    isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/10 shadow-xl"
  );

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500 pb-20">
      <Card className={cardClass}>
        {/* Header Section with Total Views & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-10">
          <div className="space-y-2">
            <h2 className={cn("text-2xl font-black font-headline flex items-center gap-3", isNight ? "text-accent" : "text-primary")}>
              <Eye className="text-orange-500 w-7 h-7" /> व्यूज मैनेजर (View Editor)
            </h2>
            <div className={cn("inline-flex items-center gap-2 px-4 py-1.5 rounded-full border-2", isNight ? "bg-white/5 border-white/10" : "bg-orange-500/5 border-orange-500/10")}>
               <span className="text-[10px] font-black uppercase tracking-widest opacity-40">Total App Views:</span>
               <span className="text-sm font-black text-orange-500">{totalViews.toLocaleString()}</span>
            </div>
          </div>

          <div className="relative w-full lg:w-80 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 group-focus-within:opacity-100 transition-opacity" />
            <Input 
              placeholder="नुस्खा या बीमारी खोजें..." 
              className={cn("pl-12 h-14 rounded-2xl font-bold transition-all", isNight ? "bg-zinc-900 border-white/10 focus:border-accent" : "bg-muted/30 focus:border-primary")} 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Recipes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRecipes.map((r: any) => {
            const currentViews = stats[r.id]?.viewCount || 0;
            const isEditing = editingId === r.id;

            return (
              <Card 
                key={r.id} 
                onClick={() => !isEditing && handleOpenEdit(r.id, currentViews)}
                className={cn(
                  "p-6 rounded-[2rem] border-2 transition-all group relative cursor-pointer flex flex-col justify-between min-h-[140px]",
                  isEditing 
                    ? (isNight ? "border-accent bg-zinc-900 shadow-2xl scale-[1.01]" : "border-accent bg-accent/5 shadow-xl scale-[1.01]")
                    : (isNight ? "bg-white/5 border-white/5 hover:border-white/20" : "bg-white border-primary/5 hover:border-primary/10 shadow-sm")
                )}
              >
                <div className="space-y-4">
                  {/* Wrap Title - No Clipping */}
                  <h3 className={cn("font-bold text-[16px] leading-snug whitespace-normal pr-4", isNight ? "text-zinc-100" : "text-primary")}>
                    {r.remedyTitle?.hi}
                  </h3>
                  
                  {/* Current View Below Title */}
                  <div className="flex items-center gap-2">
                    <Eye className="w-3.5 h-3.5 opacity-30" />
                    <span className="text-[11px] font-black uppercase opacity-40 tracking-widest">Views:</span>
                    <span className={cn("text-base font-black", isNight ? "text-orange-400" : "text-orange-600")}>
                      {currentViews.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Inline Stepper Editor */}
                {isEditing && (
                  <div className="mt-6 pt-6 border-t border-accent/20 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <Button 
                        size="icon" 
                        variant="outline" 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTempValue(prev => Math.max(0, prev - 10)); }}
                        className={cn("h-11 w-11 rounded-xl border-2", isNight ? "bg-black" : "")}
                      >
                        <Minus className="w-5 h-5" />
                      </Button>
                      <Input 
                        type="number" 
                        className="h-11 text-center font-black text-lg rounded-xl border-2" 
                        value={tempValue}
                        onChange={(e) => setTempValue(parseInt(e.target.value) || 0)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <Button 
                        size="icon" 
                        variant="outline" 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTempValue(prev => prev + 10); }}
                        className={cn("h-11 w-11 rounded-xl border-2", isNight ? "bg-black" : "")}
                      >
                        <Plus className="w-5 h-5" />
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        className="flex-1 bg-accent hover:bg-accent/90 text-white font-black uppercase text-xs tracking-widest rounded-xl h-11 shadow-lg"
                        disabled={isSaving}
                        onClick={(e) => { e.stopPropagation(); handleSave(r.id); }}
                      >
                        {isSaving ? <X className="animate-spin" /> : <><Save className="w-4 h-4 mr-2" /> Save Count</>}
                      </Button>
                      <Button 
                        variant="ghost" 
                        type="button"
                        className="h-11 w-11 p-0 rounded-xl hover:bg-red-500/10 text-red-500"
                        onClick={(e) => { e.stopPropagation(); setEditingId(null); }}
                      >
                        <X className="w-5 h-5" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Heading 1 Bottom Right */}
                {!isEditing && (
                  <div className="absolute bottom-5 right-7 opacity-20 group-hover:opacity-40 transition-opacity">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em]">Heading 1</p>
                  </div>
                )}
              </Card>
            );
          })}
          {filteredRecipes.length === 0 && (
            <div className="col-span-full py-20 text-center opacity-30 italic">कोई नुस्खा नहीं मिला</div>
          )}
        </div>
      </Card>
    </div>
  );
};
