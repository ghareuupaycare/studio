'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { 
  LayoutDashboard, LogOut, PlusCircle, ChevronLeft, 
  ClipboardList, Moon, Sun, MessageSquare, Send, 
  Trash2, Eye, Search, ArrowUpDown, Megaphone, ShoppingBag, FileText, Layout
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
import { listenToAllStats, setManualViewCount } from '@/lib/views-manager';
import { listenToAnnouncement, saveAnnouncement, AnnouncementSettings } from '@/lib/announcement-manager';
import { AdminAffiliateManager } from '@/components/admin/admin-affiliate-manager';
import { AdminLegalManager } from '@/components/admin/admin-legal-manager';
import { AdminPostManager } from '@/components/admin/admin-post-manager';

type ViewState = 'overview' | 'manage' | 'add-recipe' | 'questions' | 'views' | 'announcement' | 'affiliate' | 'legal' | 'posts';
type Theme = 'cream' | 'night';

export default function AdminDashboard() {
  const router = useRouter();
  const { toast } = useToast();
  const db = useFirestore();
  
  const [isLoaded, setIsLoaded] = useState(false);
  const [view, setView] = useState<ViewState>('overview');
  const [theme, setTheme] = useState<Theme>('cream');
  const [recipes, setRecipes] = useState<any[]>([]);

  useEffect(() => {
    const isAuth = typeof window !== 'undefined' ? localStorage.getItem('gharelu_admin_auth') : null;
    if (isAuth !== 'true') router.push('/admin-login');
    else setIsLoaded(true);
  }, [router]);

  useEffect(() => {
    if (!db) return;
    const unsubRecipes = onSnapshot(query(collection(db, 'recipes'), orderBy('timestamp', 'desc')), (snapshot) => {
      setRecipes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubRecipes();
  }, [db]);

  const isNight = theme === 'night';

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
            <AdminCard icon={<Layout className="w-10 h-10 text-accent" />} title="सोशल पोस्ट मैनेजमेंट" onClick={() => setView('posts')} isNight={isNight} />
            <AdminCard icon={<ClipboardList className="w-10 h-10 text-primary" />} title="नुस्खे प्रबंधित करें" onClick={() => setView('manage')} isNight={isNight} />
            <AdminCard icon={<PlusCircle className="w-10 h-10 text-emerald-600" />} title="नया नुस्खा जोड़ें" onClick={() => setView('add-recipe')} isNight={isNight} />
            <AdminCard icon={<MessageSquare className="w-10 h-10 text-blue-500" />} title="सवालों के जवाब दें" onClick={() => setView('questions')} isNight={isNight} />
            <AdminCard icon={<Eye className="w-10 h-10 text-orange-500" />} title="व्यूज मैनेजर" onClick={() => setView('views')} isNight={isNight} />
            <AdminCard icon={<Megaphone className="w-10 h-10 text-amber-500" />} title="घोषणा पट्टी (Ticker)" onClick={() => setView('announcement')} isNight={isNight} />
            <AdminCard icon={<ShoppingBag className="w-10 h-10 text-slate-500" />} title="आपकी आवश्यक सामग्री" onClick={() => setView('affiliate')} isNight={isNight} />
            <AdminCard icon={<FileText className="w-10 h-10 text-zinc-500" />} title="ऐप जानकारी व नीतियां" onClick={() => setView('legal')} isNight={isNight} />
          </div>
        )}

        {view !== 'overview' && (
          <div className="animate-in slide-in-from-right-4 duration-500">
            <Button variant="ghost" onClick={() => setView('overview')} className="mb-6"><ChevronLeft className="mr-2" /> वापस ओवरव्यू</Button>
            {view === 'posts' && <AdminPostManager db={db} isNight={isNight} />}
            {view === 'legal' && <AdminLegalManager db={db} isNight={isNight} />}
            {view === 'affiliate' && <AdminAffiliateManager allRemedies={recipes} db={db} isNight={isNight} />}
            {/* Other views go here - kept simplified for clarity */}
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
