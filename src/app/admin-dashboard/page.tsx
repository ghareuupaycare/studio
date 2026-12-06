'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { 
  LayoutDashboard, LogOut, PlusCircle, ChevronLeft, 
  ClipboardList, Moon, Sun, MessageSquare, Send, 
  Trash2, Sparkles, ExternalLink, Eye, Search, ArrowUpDown, Save, Megaphone, ShoppingBag, FileText
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { 
  collection, onSnapshot, query, orderBy, deleteDoc, doc, 
  addDoc, updateDoc, serverTimestamp 
} from 'firebase/firestore';
import { AdminRemedyList } from '@/components/admin/admin-remedy-list';
import { AdminForm } from '@/components/admin/admin-form';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { postAdminReply } from '@/lib/chat-sync';
import { listenToAllStats, setManualViewCount } from '@/lib/views-manager';
import { listenToAnnouncement, saveAnnouncement, COLOR_PRESETS, AnnouncementSettings } from '@/lib/announcement-manager';
import { REMEDIES as STATIC_REMEDIES } from '@/lib/remedy-data';
import { AdminAffiliateManager } from '@/components/admin/admin-affiliate-manager';
import { AdminLegalManager } from '@/components/admin/admin-legal-manager';

type ViewState = 'overview' | 'manage' | 'add-recipe' | 'questions' | 'views' | 'announcement' | 'affiliate' | 'legal';
type Theme = 'cream' | 'night';

const INITIAL_FORM_DATA = {
  mainCategoryHi: '',
  mainCategoryEn: '',
  diseaseNameHi: '',
  diseaseNameEn: '',
  remedyTitleHi: '',
  remedyTitleEn: '',
  introductionHi: '',
  introductionEn: '',
  ingredientsHi: '',
  ingredientsEn: '',
  preparationHi: '',
  preparationEn: '',
  usageHi: '',
  usageEn: '',
  dietEatHi: '',
  dietEatEn: '',
  dietAvoidHi: '',
  dietAvoidEn: '',
  routineHi: '',
  routineEn: '',
  safetyAdviceHi: '',
  safetyAdviceEn: '',
  seoKeywords: ''
};

export default function AdminDashboard() {
  const router = useRouter();
  const { toast } = useToast();
  const db = useFirestore();
  
  const [isLoaded, setIsLoaded] = useState(false);
  const [view, setView] = useState<ViewState>('overview');
  const [theme, setTheme] = useState<Theme>('cream');
  
  // Data States
  const [questions, setQuestions] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [viewStats, setViewStats] = useState<Record<string, any>>({});
  const [announcementSettings, setAnnouncementSettings] = useState<AnnouncementSettings>({
    text: { hi: '', en: '' },
    isActive: false,
    colorPreset: 'neem'
  });
  
  // Form States
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [doses, setDoses] = useState<any[]>([
    { ageRangeHi: "5-12 वर्ष", ageRangeEn: "5-12 Years", doseHi: "", doseEn: "" },
    { ageRangeHi: "13-40 वर्ष", ageRangeEn: "13-40 Years", doseHi: "", doseEn: "" },
    { ageRangeHi: "41-60 वर्ष", ageRangeEn: "41-60 Years", doseHi: "", doseEn: "" },
    { ageRangeHi: "61-80 वर्ष", ageRangeEn: "61-80 Years", doseHi: "", doseEn: "" }
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // View Manager States
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'high' | 'low'>('high');
  const [manualCounts, setManualCounts] = useState<Record<string, string>>({});

  // Image States
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [recipeImageUrl, setRecipeImageUrl] = useState<string | null>(null);

  const [replyText, setReplyText] = useState<Record<string, string>>({});

  useEffect(() => {
    const isAuth = typeof window !== 'undefined' ? localStorage.getItem('gharelu_admin_auth') : null;
    if (isAuth !== 'true') router.push('/admin-login');
    else setIsLoaded(true);
  }, [router]);

  // Listeners
  useEffect(() => {
    if (!db) return;
    
    const unsubQuestions = onSnapshot(query(collection(db, 'questions')), (snapshot) => {
      setQuestions(snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        _ts: (doc.data().timestamp as any)?.toMillis() || Date.now()
      })));
    });

    const unsubRecipes = onSnapshot(query(collection(db, 'recipes'), orderBy('timestamp', 'desc')), (snapshot) => {
      setRecipes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubStats = listenToAllStats(db, (stats) => {
      setViewStats(stats);
    });

    const unsubAnnouncement = listenToAnnouncement(db, (data) => {
      if (data) setAnnouncementSettings(data);
    });

    return () => { 
      unsubQuestions(); 
      unsubRecipes(); 
      unsubStats();
      unsubAnnouncement();
    };
  }, [db]);

  const isNight = theme === 'night';

  const groupedRecipes = useMemo(() => {
    const grouped: Record<string, Record<string, any[]>> = {};
    recipes.forEach(recipe => {
      const cat = recipe.mainCategory?.hi || 'अन्य';
      const dis = recipe.diseaseName?.hi || 'सामान्य';
      if (!grouped[cat]) grouped[cat] = {};
      if (!grouped[cat][dis]) grouped[cat][dis] = [];
      grouped[cat][dis].push(recipe);
    });
    return grouped;
  }, [recipes]);

  const groupedQuestions = useMemo(() => {
    const groups: Record<string, any> = {};
    questions.forEach(q => {
      const rid = q.remedyId || q.remedy_id || q.slug || 'unknown';
      const key = `${q.userId}_${rid}`;
      if (!groups[key]) {
        groups[key] = { userId: q.userId, remedyId: rid, remedyName: q.remedyName, messages: [] };
      }
      groups[key].messages.push(q);
    });
    return Object.values(groups).map((g: any) => ({
      ...g,
      messages: g.messages.sort((a: any, b: any) => a._ts - b._ts)
    })).sort((a: any, b: any) => {
      const lastA = a.messages[a.messages.length - 1]?._ts || 0;
      const lastB = b.messages[b.messages.length - 1]?._ts || 0;
      return lastB - lastA;
    });
  }, [questions]);

  // Combined Remedies for Stats/Affiliate View
  const allRemedies = useMemo(() => {
    return [
      ...STATIC_REMEDIES.map(r => ({ ...r, source: 'static' })),
      ...recipes.map(r => ({ 
        id: r.id, 
        name: r.remedyTitle, 
        mainCategory: r.mainCategory,
        diseaseName: r.diseaseName,
        ingredients: r.ingredients,
        source: 'live' 
      }))
    ];
  }, [recipes]);

  const allRemediesForStats = useMemo(() => {
    let filtered = allRemedies;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = allRemedies.filter(r => 
        (r.name?.hi || '').toLowerCase().includes(q) || 
        r.id.toLowerCase().includes(q)
      );
    }

    return filtered.map(r => ({
      ...r,
      title: r.name?.hi,
      category: r.mainCategory?.hi || (r.source === 'static' ? 'Static' : 'Live'),
      viewCount: viewStats[r.id]?.viewCount || 0
    })).sort((a, b) => {
      return sortOrder === 'high' ? b.viewCount - a.viewCount : a.viewCount - b.viewCount;
    });
  }, [allRemedies, viewStats, searchQuery, sortOrder]);

  const totalViewsAcrossAll = useMemo(() => {
    return Object.values(viewStats).reduce((sum, curr) => sum + (curr.viewCount || 0), 0);
  }, [viewStats]);

  // Helper for Timestamps
  const formatTime = (ts: any) => {
    if (!ts) return "";
    try {
      const ms = typeof ts.toMillis === 'function' ? ts.toMillis() : (ts.seconds ? ts.seconds * 1000 : new Date(ts).getTime());
      return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ""; }
  };

  const formatDate = (ts: any) => {
    if (!ts) return "";
    try {
      const ms = typeof ts.toMillis === 'function' ? ts.toMillis() : (ts.seconds ? ts.seconds * 1000 : new Date(ts).getTime());
      return new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'short' });
    } catch (e) { return ""; }
  };

  // Form Handlers
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleDoseChange = (index: number, field: string, value: string) => {
    const newDoses = [...doses];
    newDoses[index][field] = value;
    setDoses(newDoses);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast({ variant: "destructive", title: "File too large", description: "कृपया 2MB से कम साइज की इमेज चुनें।" });
      e.target.value = '';
      return;
    }

    setIsUploadingImage(true);
    setUploadProgress(20);

    try {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          setUploadProgress(50);
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 675;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
          setRecipeImageUrl(compressedBase64);
          setUploadProgress(100);
          setIsUploadingImage(false);
          toast({ title: "Image Ready", description: "तस्वीर सुरक्षित करने के लिए तैयार है।" });
        };
      };
    } catch (err) {
      console.error("Image processing error:", err);
      setIsUploadingImage(false);
      toast({ variant: "destructive", title: "Error", description: "इमेज प्रोसेस करने में समस्या आई।" });
    }
  };

  const handleRecipeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setIsSubmitting(true);

    const recipeData = {
      mainCategory: { hi: formData.mainCategoryHi, en: formData.mainCategoryEn },
      diseaseName: { hi: formData.diseaseNameHi, en: formData.diseaseNameEn },
      remedyTitle: { hi: formData.remedyTitleHi, en: formData.remedyTitleEn },
      introduction: { hi: formData.introductionHi, en: formData.introductionEn },
      ingredients: { hi: formData.ingredientsHi.split('\n'), en: formData.ingredientsEn.split('\n') },
      preparation: { hi: formData.preparationHi, en: formData.preparationEn },
      usage: { hi: formData.usageHi, en: formData.usageEn },
      dietEat: { hi: formData.dietEatHi, en: formData.dietEatEn },
      dietAvoid: { hi: formData.dietAvoidHi, en: formData.dietAvoidEn },
      routine: { hi: formData.routineHi, en: formData.routineEn },
      safetyAdvice: { hi: formData.safetyAdviceHi, en: formData.safetyAdviceEn },
      doses: doses.map(d => ({
        ageRange: { hi: d.ageRangeHi, en: d.ageRangeEn },
        dose: { hi: d.doseHi, en: d.doseEn }
      })),
      keywords: formData.seoKeywords.split(',').map(k => k.trim()),
      image: recipeImageUrl,
      timestamp: serverTimestamp()
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'recipes', editingId), recipeData);
        toast({ title: "नुस्खा अपडेट कर दिया गया!" });
      } else {
        await addDoc(collection(db, 'recipes'), recipeData);
        toast({ title: "नया नुस्खा जोड़ दिया गया!" });
      }
      setFormData(INITIAL_FORM_DATA);
      setRecipeImageUrl(null);
      setEditingId(null);
      setView('manage');
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "नुस्खा सेव नहीं हो सका।" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditRecipe = (recipe: any) => {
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
      seoKeywords: recipe.keywords?.join(', ') || ''
    });
    setDoses(recipe.doses?.map((d: any) => ({
      ageRangeHi: d.ageRange?.hi,
      ageRangeEn: d.ageRange?.en,
      doseHi: d.dose?.hi,
      doseEn: d.dose?.en
    })) || []);
    setRecipeImageUrl(recipe.image || null);
    setEditingId(recipe.id);
    setView('add-recipe');
  };

  const handleDeleteRecipe = async (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
    if (!db || !confirm(`क्या आप "${title}" को हटाना चाहते हैं?`)) return;
    try {
      await deleteDoc(doc(db, 'recipes', id));
      toast({ title: "नुस्खा हटा दिया गया" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error" });
    }
  };

  const handleReplyThread = async (threadKey: string, thread: any) => {
    if (!db || !replyText[threadKey]?.trim()) return;
    const latestDoc = thread.messages[thread.messages.length - 1];
    try {
      await postAdminReply(db, latestDoc.id, replyText[threadKey]);
      setReplyText(prev => ({ ...prev, [threadKey]: '' }));
      toast({ title: "जवाब भेज दिया गया!" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const handleQuestionDelete = async (qId: string) => {
    if (!db || !confirm("क्या आप इस संदेश को हटाना चाहते हैं?")) return;
    try { 
      await deleteDoc(doc(db, 'questions', qId)); 
      toast({ title: "संदेश हटा दिया गया" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const handleUpdateViews = async (id: string) => {
    const val = parseInt(manualCounts[id] || '0');
    if (isNaN(val)) return;
    try {
      await setManualViewCount(db, id, val);
      toast({ title: "व्यूज अपडेट कर दिए गए" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const handleAnnouncementSave = async () => {
    try {
      await saveAnnouncement(db, announcementSettings);
      toast({ title: "घोषणा अपडेट कर दी गई!" });
    } catch (e) {
      toast({ variant: 'destructive', title: "Error", description: "सेव करने में विफल।" });
    }
  };

  if (!isLoaded) return null;

  return (
    <div className={cn("min-h-screen flex flex-col transition-colors", isNight ? "bg-zinc-950 text-white" : "bg-[#FDFBF7] text-foreground")}>
      <header className={cn("h-14 flex items-center justify-between px-6 sticky top-0 z-50 shadow-md", isNight ? "bg-zinc-900" : "bg-primary text-white")}>
        <div className="flex items-center gap-3" onClick={() => setView('overview')}><LayoutDashboard /><h1 className="font-headline font-black text-lg cursor-pointer">एडमिन कंट्रोल</h1></div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setTheme(prev => prev === 'cream' ? 'night' : 'cream')} className="text-white">
            {isNight ? <Sun /> : <Moon />}
          </Button>
          <Button variant="ghost" onClick={() => { localStorage.removeItem('gharelu_admin_auth'); router.push('/admin-login'); }}><LogOut className="mr-2" /> लॉगआउट</Button>
        </div>
      </header>

      <main className="flex-1 p-6 max-w-5xl mx-auto w-full overflow-x-hidden">
        {view === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10 shadow-lg")} onClick={() => setView('manage')}>
              <ClipboardList className="mx-auto w-10 h-10 text-primary" />
              <h3 className="font-bold">नुस्खे प्रबंधित करें</h3>
            </Card>
            <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10 shadow-lg")} onClick={() => { setEditingId(null); setFormData(INITIAL_FORM_DATA); setView('add-recipe'); }}>
              <PlusCircle className="mx-auto w-10 h-10 text-emerald-600" />
              <h3 className="font-bold">नया नुस्खा जोड़ें</h3>
            </Card>
            <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-accent/20" : "bg-white border-accent/20 shadow-lg")} onClick={() => setView('questions')}>
              <MessageSquare className="mx-auto w-10 h-10 text-accent" />
              <h3 className="font-bold">सवालों के जवाब दें</h3>
              {questions.filter(q => !q.hasAnswer).length > 0 && <span className="bg-red-500 text-white px-2 py-0.5 rounded-full text-[10px] animate-pulse">New</span>}
            </Card>
            <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-blue-500/20 shadow-lg")} onClick={() => setView('views')}>
              <Eye className="mx-auto w-10 h-10 text-blue-500" />
              <h3 className="font-bold">व्यूज मैनेजर</h3>
              <p className={cn("text-[10px]", isNight ? "text-zinc-500" : "opacity-60")}>Total: {totalViewsAcrossAll}</p>
            </Card>
            <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10 shadow-lg")} onClick={() => setView('announcement')}>
              <Megaphone className="mx-auto w-10 h-10 text-orange-500" />
              <h3 className="font-bold">घोषणा पट्टी (Ticker)</h3>
            </Card>
            <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-amber-500/20" : "bg-white border-amber-500/20 shadow-lg")} onClick={() => setView('affiliate')}>
              <ShoppingBag className="mx-auto w-10 h-10 text-amber-500" />
              <h3 className="font-bold">आपकी आवश्यक सामग्री</h3>
              <p className={cn("text-[10px]", isNight ? "text-zinc-500" : "opacity-60")}>सामग्री लिंक प्रबंधित करें</p>
            </Card>
            <Card className={cn("p-8 text-center space-y-4 cursor-pointer rounded-[2.5rem] border-2 transition-all hover:scale-105 shadow-xl", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10 shadow-lg")} onClick={() => setView('legal')}>
              <FileText className="mx-auto w-10 h-10 text-slate-500" />
              <h3 className="font-bold">ऐप जानकारी व नीतियाँ</h3>
              <p className={cn("text-[10px]", isNight ? "text-zinc-500" : "opacity-60")}>SIDEBAR मेनू एडिट करें</p>
            </Card>
          </div>
        )}

        {view === 'legal' && (
          <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
            <Button variant="ghost" onClick={() => setView('overview')} className="mb-4"><ChevronLeft className="mr-2" /> पीछे</Button>
            <AdminLegalManager db={db} isNight={isNight} />
          </div>
        )}

        {view === 'affiliate' && (
          <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
            <Button variant="ghost" onClick={() => setView('overview')} className="mb-4"><ChevronLeft className="mr-2" /> पीछे</Button>
            <AdminAffiliateManager allRemedies={allRemedies} db={db} isNight={isNight} />
          </div>
        )}

        {view === 'announcement' && (
          <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
            <Button variant="ghost" onClick={() => setView('overview')} className="mb-4"><ChevronLeft className="mr-2" /> पीछे</Button>
            <Card className={cn("p-8 rounded-[2.5rem] border-2 shadow-xl", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/10 shadow-lg")}>
              <div className="space-y-8">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h2 className={cn("text-2xl font-black font-headline", isNight ? "text-white" : "text-primary")}>घोषणा पट्टी सेटिंग्स</h2>
                    <p className="text-xs opacity-60">होम स्क्रीन पर स्क्रॉल होने वाला संदेश</p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Label htmlFor="ticker-active" className="font-bold text-sm">प्रसारण चालू करें</Label>
                    <Switch 
                      id="ticker-active" 
                      checked={announcementSettings.isActive} 
                      onCheckedChange={(val) => setAnnouncementSettings(prev => ({ ...prev, isActive: val }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <Label className="font-bold">घोषणा का टेक्स्ट (Hindi)</Label>
                    <Textarea 
                      placeholder="हिंदी संदेश यहाँ लिखें..."
                      value={announcementSettings.text.hi}
                      onChange={(e) => setAnnouncementSettings(prev => ({ 
                        ...prev, 
                        text: { ...prev.text, hi: e.target.value } 
                      }))}
                      className={cn("min-h-[100px] rounded-2xl", isNight ? "bg-zinc-800 border-white/10 text-white placeholder:text-zinc-500" : "")}
                    />
                  </div>
                  <div className="space-y-3">
                    <Label className="font-bold">Announcement Text (English)</Label>
                    <Textarea 
                      placeholder="Write English message here..."
                      value={announcementSettings.text.en}
                      onChange={(e) => setAnnouncementSettings(prev => ({ 
                        ...prev, 
                        text: { ...prev.text, en: e.target.value } 
                      }))}
                      className={cn("min-h-[100px] rounded-2xl", isNight ? "bg-zinc-800 border-white/10 text-white placeholder:text-zinc-500" : "")}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <Label className="font-bold">टेक्स्ट कलर प्रीसेट (Day Mode)</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Object.entries(COLOR_PRESETS).map(([key, data]) => (
                      <button
                        key={key}
                        onClick={() => setAnnouncementSettings(prev => ({ ...prev, colorPreset: key }))}
                        className={cn(
                          "flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left",
                          announcementSettings.colorPreset === key 
                            ? (isNight ? "border-white bg-white/10" : "border-primary bg-primary/5 shadow-md") 
                            : (isNight ? "border-white/5 bg-zinc-800/50" : "border-primary/5 bg-muted/20")
                        )}
                      >
                        <div className="w-6 h-6 rounded-full shadow-inner" style={{ backgroundColor: data.hex }} />
                        <div className="flex flex-col">
                          <span className={cn("text-sm font-black", isNight ? "text-white" : "text-primary")}>{data.label}</span>
                          <span className="text-[10px] opacity-60 font-bold uppercase tracking-widest">{data.description}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  <p className={cn("text-[10px] italic mt-2", isNight ? "text-zinc-500" : "text-muted-foreground")}>
                    * नाइट मोड में टेक्स्ट अपने आप सफेद (White) दिखेगा ताकि डार्क बैकग्राउंड पर पढ़ने में आसानी हो।
                  </p>
                </div>

                <Button 
                  className="w-full h-14 bg-orange-500 hover:bg-orange-600 text-white rounded-2xl shadow-xl text-lg font-bold transition-all active:scale-95"
                  onClick={handleAnnouncementSave}
                >
                  <Send className="mr-2 w-5 h-5" /> बदलाव सुरक्षित करें
                </Button>
              </div>
            </Card>
          </div>
        )}

        {view === 'views' && (
          <div className="space-y-6 animate-in slide-in-from-right-4 duration-500 pb-20 max-w-full">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <Button variant="ghost" onClick={() => setView('overview')}><ChevronLeft className="mr-2" /> पीछे</Button>
              <div className="text-right">
                <p className={cn("text-xs uppercase font-black tracking-widest", isNight ? "text-zinc-400" : "opacity-60")}>कुल दृश्य (Total Views)</p>
                <h2 className="text-4xl font-black text-blue-500">{totalViewsAcrossAll}</h2>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" />
                <Input 
                  placeholder="नुस्खे का नाम खोजें..." 
                  className={cn("pl-10 h-12 rounded-2xl", isNight ? "bg-zinc-900 border-white/10 text-white" : "")} 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button 
                variant="outline" 
                className={cn("h-12 rounded-2xl gap-2", isNight ? "bg-zinc-900 border-white/10 text-white" : "")}
                onClick={() => setSortOrder(prev => prev === 'high' ? 'low' : 'high')}
              >
                <ArrowUpDown className="w-4 h-4" />
                {sortOrder === 'high' ? 'Highest First' : 'Lowest First'}
              </Button>
            </div>

            <div className="grid gap-3 max-w-full">
              {allRemediesForStats.map((r) => (
                <Card key={r.id} className={cn("p-4 md:p-6 rounded-[2rem] border-2 transition-colors overflow-hidden", isNight ? "bg-zinc-900 border-white/10" : "bg-white border-primary/5 shadow-sm")}>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex-1 min-w-0">
                      <h4 className={cn("font-bold text-lg leading-tight break-words", isNight ? "text-zinc-100" : "text-primary")}>{r.title}</h4>
                      <p className={cn("text-[10px] uppercase font-black tracking-widest mt-1", isNight ? "text-zinc-400" : "opacity-40")}>{r.category} • ID: {r.id}</p>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-4 shrink-0">
                      <div className="flex flex-col lg:items-end">
                        <span className={cn("text-[10px] font-black uppercase", isNight ? "text-zinc-500" : "opacity-40")}>वर्तमान दृश्य (Live)</span>
                        <span className="text-2xl font-black text-blue-500">{r.viewCount}</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <Input 
                            type="number"
                            placeholder="0"
                            className={cn("w-28 h-12 text-center rounded-xl font-bold pr-10", isNight ? "bg-zinc-800 border-white/10 text-white" : "")}
                            value={manualCounts[r.id] !== undefined ? manualCounts[r.id] : ''}
                            onChange={(e) => setManualCounts(prev => ({ ...prev, [r.id]: e.target.value }))}
                          />
                          <Button 
                            size="icon" 
                            className="absolute right-1 top-1 h-10 w-10 bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                            onClick={() => handleUpdateViews(r.id)}
                            disabled={manualCounts[r.id] === undefined}
                          >
                            <Save className="w-4 h-4 text-white" />
                          </Button>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-12 w-12 text-destructive hover:bg-destructive/10 rounded-xl"
                          onClick={() => {
                            if(confirm("Views को 0 करना चाहते हैं?")) {
                              setManualViewCount(db, r.id, 0);
                            }
                          }}
                        >
                          <Trash2 className="w-5 h-5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
              {allRemediesForStats.length === 0 && <div className={cn("p-20 text-center italic", isNight ? "text-zinc-500" : "opacity-30")}>कोई नुस्खा नहीं मिला</div>}
            </div>
          </div>
        )}

        {view === 'add-recipe' && (
          <div className="animate-in slide-in-from-right-4 duration-500">
            <Button variant="ghost" onClick={() => setView('overview')} className="mb-4"><ChevronLeft className="mr-2" /> पीछे</Button>
            <AdminForm 
              formData={formData}
              doses={doses}
              isSubmitting={isSubmitting}
              isUploadingImage={isUploadingImage}
              uploadProgress={uploadProgress}
              editingId={editingId}
              onInputChange={handleInputChange}
              onDoseChange={handleDoseChange}
              onAddDose={() => {}}
              onRemoveDose={() => {}}
              onImageChange={handleImageChange}
              onClearImage={() => setRecipeImageUrl(null)}
              existingImageUrl={recipeImageUrl}
              onSubmit={handleRecipeSubmit}
              onCancel={() => setView('manage')}
              isNight={isNight}
            />
          </div>
        )}

        {view === 'manage' && (
          <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
            <Button variant="ghost" onClick={() => setView('overview')} className="mb-4"><ChevronLeft className="mr-2" /> पीछे</Button>
            <AdminRemedyList 
              groupedRecipes={groupedRecipes} 
              onEdit={handleEditRecipe} 
              onDelete={handleDeleteRecipe} 
              onDeleteCategory={() => {}} 
              onDeleteSubCategory={() => {}} 
              onQuickAdd={() => setView('add-recipe')} 
              isNight={isNight} 
            />
          </div>
        )}

        {view === 'questions' && (
          <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
            <Button variant="ghost" onClick={() => setView('overview')} className="mb-4"><ChevronLeft className="mr-2" /> पीछे</Button>
            <h2 className={cn("text-2xl font-black font-headline", isNight ? "text-accent" : "")}>चैट थ्रेड्स</h2>
            <div className="grid gap-6">
              {groupedQuestions.map((group, idx) => {
                const threadKey = `${group.userId}_${group.remedyId}`;
                return (
                  <Card key={idx} className={cn("p-6 rounded-[2.5rem] border-2 shadow-sm transition-colors", isNight ? "bg-zinc-900 border-white/10 text-white" : "bg-white border-accent/20")}>
                    <div className={cn("mb-6 border-b pb-4", isNight ? "border-white/10" : "")}>
                      <button 
                        onClick={() => router.push(`/remedy/${group.remedyId}`)} 
                        className="text-left group/link flex items-center gap-2 cursor-pointer"
                      >
                        <MessageSquare className="w-5 h-5 text-accent" />
                        <h3 className={cn("text-xl font-bold transition-colors", isNight ? "text-zinc-100 group-hover/link:text-accent" : "group-hover/link:text-accent")}>
                          {group.remedyName?.hi || 'नुस्खा'}
                        </h3>
                        <ExternalLink className={cn("w-4 h-4 transition-opacity", isNight ? "opacity-60" : "opacity-40")} />
                      </button>
                    </div>
                    <div className="space-y-6 max-h-[400px] overflow-y-auto mb-6 pr-2 custom-scrollbar">
                      {group.messages.map((item: any) => (
                        <div key={item.id} className="group/msg flex flex-col space-y-1">
                          <div className="flex justify-end"><Button variant="ghost" size="icon" className="h-6 w-6 text-destructive opacity-0 group-hover/msg:opacity-100" onClick={() => handleQuestionDelete(item.id)}><Trash2 className="w-3 h-3" /></Button></div>
                          <div className="flex flex-col items-end">
                            <div className={cn("px-4 py-2 rounded-2xl rounded-tr-none max-w-[85%] border shadow-sm", isNight ? "bg-zinc-800 border-white/10 text-zinc-100" : "bg-muted/30 border-primary/5")}>
                              <p className="text-sm font-bold">{item.question}</p>
                            </div>
                            <span className={cn("text-[9px] font-bold mt-1 mr-1", isNight ? "text-zinc-500" : "opacity-40")}>
                              {formatDate(item.timestamp)}, {formatTime(item.timestamp)}
                            </span>
                          </div>
                          {item.answer && (
                            <div className="w-full flex flex-col items-start mt-4">
                              <div className={cn("px-4 py-2 rounded-2xl rounded-tl-none border-2 border-accent/40 bg-accent/5 max-w-[85%] shadow-sm", isNight ? "text-zinc-100" : "")}>
                                <p className="text-sm font-medium">{item.answer}</p>
                              </div>
                              <span className={cn("text-[9px] font-bold mt-1 ml-1", isNight ? "text-zinc-500" : "opacity-40")}>
                                {formatDate(item.answeredAt)}, {formatTime(item.answeredAt)}
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className={cn("pt-4 border-t flex gap-2", isNight ? "border-white/10" : "")}>
                      <Textarea 
                        placeholder="जवाब लिखें..." 
                        value={replyText[threadKey] || ''} 
                        onChange={(e) => setReplyText(prev => ({ ...prev, [threadKey]: e.target.value }))} 
                        className={cn("rounded-2xl transition-colors", isNight ? "bg-zinc-800 border-white/10 text-white placeholder:text-zinc-500" : "")} 
                      />
                      <Button className="bg-accent text-white rounded-2xl" onClick={() => handleReplyThread(threadKey, group)} disabled={!replyText[threadKey]?.trim()}><Send className="w-4 h-4" /></Button>
                    </div>
                  </Card>
                );
              })}
              {groupedQuestions.length === 0 && <div className="p-20 text-center opacity-30 italic">कोई चैट नहीं है</div>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
