'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  LayoutDashboard, LogOut, PlusCircle, ChevronLeft, 
  ClipboardList, Moon, Sun, MessageSquare, Send, 
  Trash2, Eye, Search, ArrowUpDown, Megaphone, ShoppingBag, FileText, Layout,
  Save, Loader2, CheckCircle2, Clock, Pencil, X, Check, Sparkles
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useFirestore, useStorage } from '@/firebase';
import { 
  collection, onSnapshot, query, orderBy, deleteDoc, doc, 
  addDoc, updateDoc, serverTimestamp, where, limit 
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { AdminRemedyList } from '@/components/admin/admin-remedy-list';
import { AdminForm } from '@/components/admin/admin-form';
import { cn } from '@/lib/utils';
import { listenToAllStats, setManualViewCount } from '@/lib/views-manager';
import { listenToAnnouncement, saveAnnouncement, AnnouncementSettings, COLOR_PRESETS } from '@/lib/announcement-manager';
import { AdminAffiliateManager } from '@/components/admin/admin-affiliate-manager';
import { AdminLegalManager } from '@/components/admin/admin-legal-manager';
import { AdminPostManager } from '@/components/admin/admin-post-manager';
import { postAdminReply } from '@/lib/chat-sync';

type ViewState = 'overview' | 'manage' | 'add-recipe' | 'questions' | 'views' | 'announcement' | 'affiliate' | 'legal' | 'posts';
type Theme = 'cream' | 'night';

const INITIAL_FORM = {
  mainCategoryHi: '', mainCategoryEn: '',
  diseaseNameHi: '', diseaseNameEn: '',
  remedyTitleHi: '', remedyTitleEn: '',
  introductionHi: '', introductionEn: '',
  ingredientsHi: '', ingredientsEn: '',
  preparationHi: '', preparationEn: '',
  usageHi: '', usageEn: '',
  dietEatHi: '', dietEatEn: '',
  dietAvoidHi: '', dietAvoidEn: '',
  routineHi: '', routineEn: '',
  safetyAdviceHi: '', safetyAdviceEn: '',
  seoKeywords: '',
  image: ''
};

const DEFAULT_DOSES = [
  { ageRangeHi: "5-12 वर्ष", ageRangeEn: "5-12 Years", doseHi: "", doseEn: "" },
  { ageRangeHi: "13-40 वर्ष", ageRangeEn: "13-40 Years", doseHi: "", doseEn: "" },
  { ageRangeHi: "41-60 वर्ष", ageRangeEn: "41-60 Years", doseHi: "", doseEn: "" },
  { ageRangeHi: "61-80 वर्ष", ageRangeEn: "61-80 Years", doseHi: "", doseEn: "" }
];

export default function AdminDashboard() {
  const router = useRouter();
  const { toast } = useToast();
  const db = useFirestore();
  const storage = useStorage();
  
  const [isLoaded, setIsLoaded] = useState(false);
  const [view, setView] = useState<ViewState>('overview');
  const [theme, setTheme] = useState<Theme>('cream');
  
  // Data States
  const [recipes, setRecipes] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, any>>({});
  const [questions, setQuestions] = useState<any[]>([]);
  const [announcementSettings, setAnnouncementSettings] = useState<AnnouncementSettings | null>(null);

  // Form States
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [doses, setDoses] = useState(DEFAULT_DOSES);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  // Chat/QA States
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editField, setEditField] = useState<'question' | 'answer'>('answer');
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    const isAuth = typeof window !== 'undefined' ? localStorage.getItem('gharelu_admin_auth') : null;
    if (isAuth !== 'true') router.push('/admin-login');
    else setIsLoaded(true);
  }, [router]);

  useEffect(() => {
    if (!db || !isLoaded) return;

    const unsubRecipes = onSnapshot(query(collection(db, 'recipes'), orderBy('timestamp', 'desc')), (snapshot) => {
      setRecipes(snapshot.docs.map(doc => {
        const data = doc.data();
        return { 
          id: doc.id, 
          ...data,
          name: data.remedyTitle || { hi: 'Untitled', en: 'Untitled' }
        };
      }));
    });

    const unsubQuestions = onSnapshot(query(collection(db, 'questions'), orderBy('timestamp', 'desc'), limit(500)), (snapshot) => {
      setQuestions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubStats = listenToAllStats(db, setStats);
    const unsubAnnounce = listenToAnnouncement(db, setAnnouncementSettings);

    return () => {
      unsubRecipes();
      unsubQuestions();
      unsubStats();
      unsubAnnounce();
    };
  }, [db, isLoaded]);

  const groupedRecipes = useMemo(() => {
    const groups: Record<string, Record<string, any[]>> = {};
    recipes.forEach(r => {
      const cat = r.mainCategory?.hi || 'अन्य';
      const dis = r.diseaseName?.hi || 'सामान्य';
      if (!groups[cat]) groups[cat] = {};
      if (!groups[cat][dis]) groups[cat][dis] = [];
      groups[cat][dis].push(r);
    });
    return groups;
  }, [recipes]);

  const groupedThreads = useMemo(() => {
    const groups: Record<string, any> = {};
    questions.forEach(q => {
      const key = `${q.userId}_${q.remedyId}`;
      if (!groups[key]) {
        groups[key] = {
          key,
          userId: q.userId,
          remedyId: q.remedyId,
          remedyName: q.remedyName,
          messages: [],
          lastTimestamp: q.timestamp,
          hasUnread: false
        };
      }
      groups[key].messages.push(q);
      
      // Logic for thread unread badge
      if (q.question && !q.hasAnswer) groups[key].hasUnread = true;
      
      const ts = q.timestamp?.toMillis() || q.timestamp?.seconds * 1000 || 0;
      if (ts > (groups[key].lastTimestamp?.toMillis() || groups[key].lastTimestamp?.seconds * 1000 || 0)) {
        groups[key].lastTimestamp = q.timestamp;
      }
    });

    const result = Object.values(groups).map((g: any) => {
      // STRICT CHRONOLOGICAL SORT within thread
      g.messages.sort((a: any, b: any) => {
        const tA = a.timestamp?.toMillis?.() || a.timestamp?.seconds * 1000 || 0;
        const tB = b.timestamp?.toMillis?.() || b.timestamp?.seconds * 1000 || 0;
        return tA - tB;
      });
      return g;
    });

    return result.sort((a: any, b: any) => 
      (b.lastTimestamp?.toMillis() || b.lastTimestamp?.seconds * 1000 || 0) - 
      (a.lastTimestamp?.toMillis() || a.lastTimestamp?.seconds * 1000 || 0)
    );
  }, [questions]);

  const formatTime = (ts: any) => {
    try {
      const ms = ts?.toMillis?.() || ts?.seconds * 1000 || new Date(ts).getTime();
      return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (e) { return ""; }
  };

  const formatDate = (ts: any) => {
    try {
      const ms = ts?.toMillis?.() || ts?.seconds * 1000 || new Date(ts).getTime();
      return new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'short' });
    } catch (e) { return ""; }
  };

  const handleInputChange = (e: any) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleDoseChange = (idx: number, field: string, val: string) => {
    const newDoses = [...doses];
    (newDoses[idx] as any)[field] = val;
    setDoses(newDoses);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !storage) return;

    setIsUploadingImage(true);
    const fileRef = ref(storage, `remedy_images/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(fileRef, file);

    uploadTask.on('state_changed', 
      (snapshot) => setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
      (error) => {
        toast({ variant: 'destructive', title: "Upload Error", description: error.message });
        setIsUploadingImage(false);
      },
      async () => {
        const url = await getDownloadURL(uploadTask.snapshot.ref);
        setFormData(prev => ({ ...prev, image: url }));
        setIsUploadingImage(false);
        toast({ title: "Image Uploaded", description: "इमेज सफलतापूर्वक जोड़ी गई।" });
      }
    );
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setIsSubmitting(true);

    const payload = {
      mainCategory: { hi: formData.mainCategoryHi, en: formData.mainCategoryEn },
      diseaseName: { hi: formData.diseaseNameHi, en: formData.diseaseNameEn },
      remedyTitle: { hi: formData.remedyTitleHi, en: formData.remedyTitleEn },
      introduction: { hi: formData.introductionHi, en: formData.introductionEn },
      ingredients: { hi: formData.ingredientsHi.split('\n'), en: formData.ingredientsEn.split('\n') },
      preparation: { hi: formData.preparationHi, en: formData.preparationEn },
      usage: { hi: formData.usageHi, en: formData.usageEn },
      doses: doses.map(d => ({
        ageRange: { hi: d.ageRangeHi, en: d.ageRangeEn },
        dose: { hi: d.doseHi, en: d.doseEn }
      })),
      dietEat: { hi: formData.dietEatHi, en: formData.dietEatEn },
      dietAvoid: { hi: formData.dietAvoidHi, en: formData.dietAvoidEn },
      routine: { hi: formData.routineHi, en: formData.routineEn },
      safetyAdvice: { hi: formData.safetyAdviceHi, en: formData.safetyAdviceEn },
      keywords: formData.seoKeywords.split(',').map(k => k.trim()),
      image: formData.image,
      timestamp: serverTimestamp()
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'recipes', editingId), payload);
        toast({ title: "Updated", description: "नुस्खा अपडेट कर दिया गया है।" });
      } else {
        await addDoc(collection(db, 'recipes'), payload);
        toast({ title: "Saved", description: "नया नुस्खा लाइव हो गया है।" });
      }
      setFormData(INITIAL_FORM);
      setDoses(DEFAULT_DOSES);
      setEditingId(null);
      setView('manage');
    } catch (e) {
      toast({ variant: 'destructive', title: "Error", description: "सुरक्षित करने में विफल।" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (recipe: any) => {
    setEditingId(recipe.id);
    setFormData({
      mainCategoryHi: recipe.mainCategory?.hi || '',
      mainCategoryEn: recipe.mainCategory?.en || '',
      diseaseNameHi: recipe.diseaseName?.hi || '',
      diseaseNameEn: recipe.diseaseName?.en || '',
      remedyTitleHi: recipe.remedyTitle?.hi || '',
      remedyTitleEn: recipe.remedyTitle?.en || '',
      introductionHi: Array.isArray(recipe.introduction?.hi) ? recipe.introduction.hi.join('\n') : (recipe.introduction?.hi || ''),
      introductionEn: Array.isArray(recipe.introduction?.en) ? recipe.introduction.en.join('\n') : (recipe.introduction?.en || ''),
      ingredientsHi: Array.isArray(recipe.ingredients?.hi) ? recipe.ingredients.hi.join('\n') : (recipe.ingredients?.hi || ''),
      ingredientsEn: Array.isArray(recipe.ingredients?.en) ? recipe.ingredients.en.join('\n') : (recipe.ingredients?.en || ''),
      preparationHi: recipe.preparation?.hi || '',
      preparationEn: recipe.preparation?.en || '',
      usageHi: recipe.usage?.hi || '',
      usageEn: recipe.usage?.en || '',
      dietEatHi: recipe.dietEat?.hi || '',
      dietEatEn: recipe.dietEat?.en || '',
      dietAvoidHi: recipe.dietAvoid?.hi || '',
      dietAvoidEn: recipe.dietAvoid?.en || '',
      routineHi: recipe.routine?.hi || '',
      routineEn: recipe.routine?.en || '',
      safetyAdviceHi: recipe.safetyAdvice?.hi || '',
      safetyAdviceEn: recipe.safetyAdvice?.en || '',
      seoKeywords: recipe.keywords?.join(', ') || '',
      image: recipe.image || ''
    });
    setDoses(recipe.doses?.map((d: any) => ({
      ageRangeHi: d.ageRange?.hi || '',
      ageRangeEn: d.ageRange?.en || '',
      doseHi: d.dose?.hi || '',
      doseEn: d.dose?.en || ''
    })) || DEFAULT_DOSES);
    setView('add-recipe');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (e: any, id: string, title: string) => {
    e.stopPropagation();
    if (!confirm(`क्या आप "${title}" को डिलीट करना चाहते हैं?`)) return;
    try {
      await deleteDoc(doc(db, 'recipes', id));
      toast({ title: "Deleted", description: "नुस्खा हटा दिया गया है।" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error" });
    }
  };

  const handleSendAdminChat = async (threadKey: string) => {
    const text = replyText[threadKey];
    if (!text?.trim() || !db) return;
    
    const thread = groupedThreads.find(t => t.key === threadKey);
    if (!thread) return;

    const latestUnanswered = [...thread.messages].reverse().find(m => m.question && !m.hasAnswer);
    
    try {
      if (latestUnanswered) {
        await postAdminReply(db, latestUnanswered.id, text);
      } else {
        await addDoc(collection(db, 'questions'), {
          remedyId: thread.remedyId,
          remedyName: thread.remedyName,
          userId: thread.userId,
          question: "", 
          answer: text.trim(),
          hasAnswer: true,
          isRead: false,
          timestamp: serverTimestamp(),
          answeredAt: serverTimestamp()
        });
      }
      setReplyText(prev => ({ ...prev, [threadKey]: '' }));
      toast({ title: "Reply Sent" });
    } catch (e) {
      toast({ variant: 'destructive', title: "Error" });
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!confirm("Delete this message?")) return;
    try {
      await deleteDoc(doc(db, 'questions', id));
      toast({ title: "Deleted" });
    } catch (e) {
      toast({ variant: 'destructive', title: "Error" });
    }
  };

  const handleSaveEdit = async (id: string, field: 'question' | 'answer') => {
    if (!db) return;
    try {
      await updateDoc(doc(db, 'questions', id), { 
        [field]: editValue, 
        hasAnswer: field === 'answer' ? !!editValue : true 
      });
      setEditingMessageId(null);
      toast({ title: "Updated" });
    } catch (e) {
      toast({ variant: 'destructive', title: "Error" });
    }
  };

  const handleSaveTicker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !announcementSettings) return;
    try {
      await saveAnnouncement(db, announcementSettings);
      toast({ title: "Ticker Updated", description: "घोषणा पट्टी लाइव हो गई है।" });
    } catch (e) {
      toast({ variant: 'destructive', title: "Error" });
    }
  };

  const handleUpdateViews = async (id: string, newVal: string) => {
    const count = parseInt(newVal);
    if (isNaN(count)) return;
    try {
      await setManualViewCount(db, id, count);
      toast({ title: "Views Updated" });
    } catch (e) {}
  };

  const isNight = theme === 'night';
  if (!isLoaded) return null;

  return (
    <div className={cn("min-h-screen flex flex-col transition-colors", isNight ? "bg-zinc-950 text-white" : "bg-[#FDFBF7] text-foreground")}>
      <header className={cn("h-14 flex items-center justify-between px-6 sticky top-0 z-50 shadow-md", isNight ? "bg-zinc-900 border-b border-white/5" : "bg-primary text-white")}>
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setView('overview')}>
          <LayoutDashboard className="w-5 h-5" />
          <h1 className="font-headline font-black text-lg">एडमिन कंट्रोल</h1>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setTheme(prev => prev === 'cream' ? 'night' : 'cream')} className="text-white hover:bg-white/10">
            {isNight ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </Button>
          <Button variant="ghost" onClick={() => { localStorage.removeItem('gharelu_admin_auth'); router.push('/admin-login'); }} className="text-white hover:bg-white/10">
            <LogOut className="mr-2 w-4 h-4" /> लॉगआउट
          </Button>
        </div>
      </header>

      <main className="flex-1 p-6 max-w-5xl mx-auto w-full overflow-x-hidden">
        {view === 'overview' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-500">
            <AdminCard icon={<Layout className="w-10 h-10 text-accent" />} title="सोशल पोस्ट मैनेजमेंट" onClick={() => setView('posts')} isNight={isNight} />
            <AdminCard icon={<ClipboardList className="w-10 h-10 text-primary" />} title="नुस्खे प्रबंधित करें" onClick={() => setView('manage')} isNight={isNight} />
            <AdminCard icon={<PlusCircle className="w-10 h-10 text-emerald-600" />} title="नया नुस्खा जोड़ें" onClick={() => setView('add-recipe')} isNight={isNight} />
            <AdminCard icon={<MessageSquare className="w-10 h-10 text-blue-500" />} title="सवालों के जवाब दें" onClick={() => setView('questions')} isNight={isNight} />
            <AdminCard icon={<Eye className="w-10 h-10 text-orange-500" />} title="व्यूज मैनेजर" onClick={() => setView('views')} isNight={isNight} />
            <AdminCard icon={<Megaphone className="w-10 h-10 text-amber-500" />} title="घोषणा पट्टी (Ticker)" onClick={() => setView('announcement')} isNight={isNight} />
            <AdminCard icon={<ShoppingBag className="w-10 h-10 text-slate-500" />} title="आपकी आवश्यक सामग्री" onClick={() => setView('affiliate')} isNight={isNight} />
            <AdminCard icon={<FileText className="w-10 h-10 text-zinc-500" />} title="ऐप जानकारी व नीतियां" onClick={() => setView('legal')} isNight={isNight} />
          </div>
        ) : (
          <div className="animate-in slide-in-from-right-4 duration-500 pb-20">
            <Button variant="ghost" onClick={() => { setView('overview'); setSelectedThreadKey(null); }} className="mb-6 hover:bg-primary/10">
              <ChevronLeft className="mr-2" /> वापस ओवरव्यू
            </Button>

            {view === 'posts' && <AdminPostManager db={db} isNight={isNight} />}
            {view === 'legal' && <AdminLegalManager db={db} isNight={isNight} />}
            {view === 'affiliate' && <AdminAffiliateManager allRemedies={recipes} db={db} isNight={isNight} />}
            
            {view === 'manage' && (
              <AdminRemedyList 
                groupedRecipes={groupedRecipes} 
                onEdit={handleEdit} 
                onDelete={handleDelete}
                onDeleteCategory={() => {}}
                onDeleteSubCategory={() => {}}
                onQuickAdd={(cat, dis) => {
                  setFormData({ ...INITIAL_FORM, mainCategoryHi: cat?.hi || '', mainCategoryEn: cat?.en || '', diseaseNameHi: dis?.hi || '', diseaseNameEn: dis?.en || '' });
                  setView('add-recipe');
                }}
                isNight={isNight}
              />
            )}

            {view === 'add-recipe' && (
              <AdminForm 
                formData={formData} doses={doses} isSubmitting={isSubmitting} isUploadingImage={isUploadingImage}
                uploadProgress={uploadProgress} editingId={editingId} onInputChange={handleInputChange}
                onDoseChange={handleDoseChange} onAddDose={() => {}} onRemoveDose={() => {}}
                onImageChange={handleImageChange} onClearImage={() => setFormData(p => ({...p, image: ''}))}
                existingImageUrl={formData.image} onSubmit={handleSaveRecipe} onCancel={() => setView('manage')}
                isNight={isNight}
              />
            )}

            {view === 'announcement' && announcementSettings && (
              <Card className={cn("p-8 rounded-[2.5rem] border-2", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10 shadow-xl")}>
                <h2 className="text-xl font-headline font-black mb-6 flex items-center gap-2"><Megaphone className="text-amber-500" /> घोषणा पट्टी (Announcement Ticker)</h2>
                <form onSubmit={handleSaveTicker} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label>हिंदी मैसेज</Label>
                      <Input value={announcementSettings.text.hi} onChange={e => setAnnouncementSettings({...announcementSettings, text: {...announcementSettings.text, hi: e.target.value}})} className={isNight ? "bg-zinc-800" : ""} />
                    </div>
                    <div className="space-y-2">
                      <Label>English Message</Label>
                      <Input value={announcementSettings.text.en} onChange={e => setAnnouncementSettings({...announcementSettings, text: {...announcementSettings.text, en: e.target.value}})} className={isNight ? "bg-zinc-800" : ""} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {Object.entries(COLOR_PRESETS).map(([key, p]) => (
                      <button 
                        key={key} type="button" 
                        onClick={() => setAnnouncementSettings({...announcementSettings, colorPreset: key})}
                        className={cn("px-4 py-2 rounded-xl text-xs font-bold border-2 transition-all", announcementSettings.colorPreset === key ? "border-primary scale-95 shadow-inner" : "border-transparent opacity-60")}
                        style={{ backgroundColor: p.hex + '20', color: p.hex }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 p-4 rounded-xl bg-primary/5">
                    <input type="checkbox" checked={announcementSettings.isActive} onChange={e => setAnnouncementSettings({...announcementSettings, isActive: e.target.checked})} className="w-5 h-5 accent-primary" />
                    <Label className="font-bold">टिकर को लाइव दिखाएं (Active)</Label>
                  </div>
                  <Button type="submit" className="w-full h-12 bg-accent hover:bg-accent/90 text-white font-black rounded-2xl"><Save className="mr-2" /> अपडेट सेव करें</Button>
                </form>
              </Card>
            )}

            {view === 'views' && (
              <Card className={cn("p-6 rounded-[2.5rem] border-2", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10")}>
                <h2 className="text-xl font-headline font-black mb-6 flex items-center gap-2"><Eye className="text-orange-500" /> व्यूज मैनेजर (View Count Editor)</h2>
                <div className="space-y-3">
                  {recipes.map(r => (
                    <div key={r.id} className="flex items-center justify-between p-4 border rounded-2xl">
                      <div className="flex-1">
                        <p className="font-bold text-sm truncate">{r.remedyTitle?.hi}</p>
                        <p className="text-[10px] opacity-40">ID: {r.id}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Input 
                          type="number" 
                          className="w-24 h-9 text-center font-black" 
                          defaultValue={stats[r.id]?.viewCount || 0}
                          onBlur={(e) => handleUpdateViews(r.id, e.target.value)}
                        />
                        <span className="text-xs font-bold opacity-60">Views</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {view === 'questions' && (
              <div className="space-y-4">
                <h2 className="text-xl font-headline font-black mb-4 flex items-center gap-2">
                  <MessageSquare className="text-blue-500" /> यूज़र्स के अनुभव व सवाल
                </h2>
                
                {!selectedThreadKey ? (
                  <div className="grid gap-3">
                    {groupedThreads.length === 0 ? (
                      <p className="text-center opacity-40 py-20 italic">अभी कोई बातचीत नहीं है</p>
                    ) : groupedThreads.map(thread => (
                      <Card 
                        key={thread.key} 
                        onClick={() => setSelectedThreadKey(thread.key)}
                        className={cn(
                          "p-5 rounded-[2rem] border-2 cursor-pointer transition-all hover:scale-[1.01] active:scale-95 relative",
                          thread.hasUnread ? "border-blue-500 shadow-md bg-blue-500/5" : "opacity-70 grayscale-[0.5]",
                          isNight ? "bg-zinc-900" : "bg-white"
                        )}
                      >
                        {thread.hasUnread && (
                          <span className="absolute -top-1 -right-1 flex h-4 w-4">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 border-2 border-white"></span>
                          </span>
                        )}
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-[10px] font-black uppercase text-blue-500 tracking-[0.2em]">{thread.remedyName?.hi || 'नया सवाल'}</span>
                          <span className="text-[10px] opacity-40 font-bold flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {thread.lastTimestamp ? formatDate(thread.lastTimestamp) + ', ' + formatTime(thread.lastTimestamp) : ''}
                          </span>
                        </div>
                        <p className="font-bold text-sm">User: {thread.userId}</p>
                        <p className="text-xs opacity-60 line-clamp-1 mt-1 italic">
                          {thread.messages[thread.messages.length - 1].question || thread.messages[thread.messages.length - 1].answer}
                        </p>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col h-[70vh] rounded-[2.5rem] border-2 overflow-hidden bg-zinc-900/5">
                    <div className="p-4 border-b flex items-center justify-between bg-primary/5">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedThreadKey(null)}><ChevronLeft className="mr-2 w-4 h-4"/> वापस थ्रेड्स</Button>
                      <div className="text-center">
                        <p className="text-[10px] font-black uppercase opacity-40">User ID: {selectedThreadKey.split('_')[0]}</p>
                      </div>
                      <div className="w-20" />
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 pt-10 space-y-6">
                      {(() => {
                        const thread = groupedThreads.find(t => t.key === selectedThreadKey);
                        if (!thread) return null;

                        // WHATSAPP FLATTENING: Turn document-pairs into a single chronological timeline
                        const timeline: any[] = [];
                        thread.messages.forEach((m: any) => {
                          if (m.question?.trim()) {
                            timeline.push({ 
                              id: m.id, 
                              type: 'user', 
                              text: m.question, 
                              time: m.timestamp, 
                              field: 'question',
                              isUnanswered: !m.hasAnswer
                            });
                          }
                          if (m.answer?.trim()) {
                            timeline.push({ 
                              id: m.id, 
                              type: 'admin', 
                              text: m.answer, 
                              time: m.answeredAt || m.timestamp, 
                              field: 'answer'
                            });
                          }
                        });

                        // Strict Sort by time
                        timeline.sort((a, b) => {
                          const tA = a.time?.toMillis?.() || a.time?.seconds * 1000 || 0;
                          const tB = b.time?.toMillis?.() || b.time?.seconds * 1000 || 0;
                          return tA - tB;
                        });

                        return timeline.map((msg, idx) => (
                          <div key={`${msg.id}_${msg.field}_${idx}`} className={cn(
                            "flex flex-col w-full",
                            msg.type === 'user' ? "items-start" : "items-end"
                          )}>
                            <div className={cn(
                              "flex items-end gap-2 group max-w-[85%]",
                              msg.type === 'admin' && "flex-row-reverse"
                            )}>
                              <div className={cn(
                                "px-4 py-2 rounded-2xl border shadow-sm transition-all",
                                msg.type === 'user' 
                                  ? (msg.isUnanswered 
                                      ? (isNight ? "bg-blue-900/20 border-blue-500/50 rounded-tl-none" : "bg-blue-50 border-blue-500/40 shadow-inner rounded-tl-none")
                                      : (isNight ? "bg-zinc-800 border-white/10 rounded-tl-none" : "bg-white border-primary/5 rounded-tl-none"))
                                  : "bg-accent/5 border-2 border-accent/40 rounded-tr-none"
                              )}>
                                {msg.type === 'admin' && (
                                  <div className="flex items-center gap-2 mb-1">
                                    <div className="bg-accent p-0.5 rounded-full"><Sparkles className="w-2 h-2 text-white" /></div>
                                    <span className="text-[9px] font-black text-accent uppercase tracking-[0.2em]">वैद्य जी</span>
                                  </div>
                                )}

                                {editingMessageId === msg.id && editField === msg.field ? (
                                  <div className="flex gap-2 min-w-[200px]">
                                    <Input value={editValue} onChange={e => setEditValue(e.target.value)} className="h-8 text-sm" autoFocus />
                                    <Button size="icon" className={cn("h-8 w-8", msg.type === 'admin' && "bg-accent")} onClick={() => handleSaveEdit(msg.id, msg.field)}><Check className="w-3 h-3"/></Button>
                                  </div>
                                ) : (
                                  <p className={cn("text-sm font-bold", msg.type === 'admin' && "font-medium")}>{msg.text}</p>
                                )}
                              </div>

                              <div className="flex gap-1 transition-opacity opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                                <button onClick={() => { setEditingMessageId(msg.id); setEditField(msg.field); setEditValue(msg.text); }} className="p-1 hover:text-blue-500"><Pencil className="w-3 h-3"/></button>
                                <button onClick={() => handleDeleteMessage(msg.id)} className="p-1 hover:text-red-500"><Trash2 className="w-3 h-3"/></button>
                              </div>
                            </div>
                            <span className={cn(
                              "text-[9px] font-bold opacity-30 mt-1",
                              msg.type === 'user' ? "ml-1" : "mr-1 text-right"
                            )}>
                              {formatDate(msg.time)}, {formatTime(msg.time)}
                            </span>
                          </div>
                        ));
                      })()}
                    </div>

                    <div className="p-4 bg-white/5 border-t border-white/10">
                      <div className="flex gap-2">
                        <Input 
                          placeholder="अपना संदेश यहाँ लिखें..." 
                          value={replyText[selectedThreadKey] || ''} 
                          onChange={e => setReplyText(prev => ({...prev, [selectedThreadKey!]: e.target.value}))}
                          onKeyDown={e => e.key === 'Enter' && handleSendAdminChat(selectedThreadKey!)}
                          className={isNight ? "bg-black/40" : "bg-white"}
                        />
                        <Button onClick={() => handleSendAdminChat(selectedThreadKey!)} className="bg-accent text-white px-6"><Send className="w-4 h-4 mr-2" /> भेजें</Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

const AdminCard = ({ icon, title, onClick, isNight }: any) => (
  <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10 shadow-lg")} onClick={onClick}>
    <div className="mx-auto flex justify-center">{icon}</div>
    <h3 className="font-bold">{title}</h3>
  </Card>
);
