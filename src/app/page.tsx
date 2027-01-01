'use client';

import React, { useState, useEffect, useMemo, Suspense, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { TopBar } from '@/components/gharelu/top-bar';
import { BottomNav } from '@/components/gharelu/bottom-nav';
import { HomeView } from '@/components/gharelu/home-view';
import { CategoryDetailView } from '@/components/gharelu/category-detail-view';
import { FavoritesOverlay } from '@/components/gharelu/favorites-overlay';
import { NotificationsOverlay } from '@/components/gharelu/notifications-overlay';
import { PostFeed } from '@/components/gharelu/post-feed';
import { AppSplashScreen } from '@/components/gharelu/app-splash-screen';
import { cn } from '@/lib/utils';
import { REMEDIES as STATIC_REMEDIES, Remedy } from '@/lib/remedy-data';
import { useFirestore } from '@/firebase';
import { collection, onSnapshot, query, orderBy, where, limit } from 'firebase/firestore';
import { listenToAnnouncement, AnnouncementSettings } from '@/lib/announcement-manager';
import { Post } from '@/lib/post-manager';
import { getChatUserId } from '@/lib/chat-sync';

export type Language = 'hi' | 'en';
export type Theme = 'cream' | 'night';

class AppErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: any, errorInfo: any) {
    console.error("Critical App Crash:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDFBF7] flex flex-col items-center justify-center p-8 text-center space-y-6">
          <div className="text-6xl animate-bounce">🌿</div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-primary font-headline">ऐप लोड होने में समस्या आई</h2>
            <p className="text-muted-foreground font-medium">कृपया पेज को रिफ्रेश करें या कुछ देर बाद प्रयास करें।</p>
          </div>
          <button onClick={() => window.location.reload()} className="bg-[#14532D] text-white px-8 py-3 rounded-full font-bold shadow-lg">पेज रिफ्रेश करें</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function GhareluUpayAppContent() {
  const db = useFirestore();
  const searchParams = useSearchParams();
  const urlRemedyId = searchParams.get('remedyId');
  
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedIllnessId, setSelectedIllnessId] = useState<string | null>(null);
  const [selectedRemedyId, setSelectedRemedyId] = useState<string | null>(null);
  const [isDetailView, setIsDetailView] = useState(false);
  const [isPostsView, setIsPostsView] = useState(false);
  const [lang, setLang] = useState<Language>('hi');
  const [theme, setTheme] = useState<Theme>('cream');
  
  const [liveRecipes, setLiveRecipes] = useState<Remedy[]>([]);
  const [livePosts, setLivePosts] = useState<Post[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [readRemedyIds, setReadRemedyIds] = useState<string[]>([]);
  const [privateAnswers, setPrivateAnswers] = useState<any[]>([]);
  const [socialNotifications, setSocialNotifications] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [announcementSettings, setAnnouncementSettings] = useState<AnnouncementSettings | null>(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const allRemedies = useMemo(() => [...STATIC_REMEDIES, ...liveRecipes], [liveRecipes]);

  // Deep linking for specific posts
  useEffect(() => {
    if (urlRemedyId?.startsWith('post:')) {
      setIsPostsView(true);
      setSelectedCategoryId(null);
    }
  }, [urlRemedyId]);

  useEffect(() => {
    if (!db) return;
    const myId = getChatUserId();

    // Remedies Listener
    const unsubRecipes = onSnapshot(query(collection(db, 'recipes'), orderBy('timestamp', 'desc')), (snapshot) => {
      setLiveRecipes(snapshot.docs.map(doc => ({
        id: doc.id,
        serialNumber: "Live",
        name: doc.data().remedyTitle,
        diseaseName: doc.data().diseaseName,
        illnessId: doc.data().diseaseName?.en?.toLowerCase().replace(/\s+/g, '_') || 'live',
        categoryId: doc.data().mainCategory?.en?.toLowerCase().replace(/\s+/g, '_') || 'live',
        mainCategory: doc.data().mainCategory,
        introduction: doc.data().introduction,
        doses: doc.data().doses || [],
        ingredients: doc.data().ingredients,
        preparation: doc.data().preparation,
        usage: doc.data().usage,
        dietEat: doc.data().dietEat,
        dietAvoid: doc.data().dietAvoid,
        routine: doc.data().routine,
        safetyAdvice: doc.data().safetyAdvice,
        disclaimer: { hi: "", en: "" },
        keywords: doc.data().keywords || [],
        timestamp: doc.data().timestamp?.toMillis() || Date.now(),
        image: doc.data().image
      } as Remedy)));
    });

    // Posts Listener
    const unsubPosts = onSnapshot(query(collection(db, 'posts'), where('status', 'in', ['approved', 'pending', 'flagged'])), (snapshot) => {
      setLivePosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post)));
    });

    // Vaidya Ji Replies Listener
    const unsubAnswers = onSnapshot(query(collection(db, 'questions'), where('userId', '==', myId)), (snapshot) => {
      setPrivateAnswers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter((q: any) => q.hasAnswer && !q.isRead));
    });

    // Social Replies Listener (Notifications for comments)
    const unsubSocial = onSnapshot(query(collection(db, 'comments'), where('replyToUserId', '==', myId), where('status', '==', 'visible')), (snapshot) => {
      setSocialNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter((c: any) => !c.isRead));
    });

    return () => { unsubRecipes(); unsubPosts(); unsubAnswers(); unsubSocial(); listenToAnnouncement(db, setAnnouncementSettings)(); };
  }, [db]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const favs = localStorage.getItem('gharelu-favorites');
      if (favs) setFavorites(JSON.parse(favs));
      const reads = localStorage.getItem('gharelu-read-remedy-ids');
      if (reads) setReadRemedyIds(JSON.parse(reads));
    } catch (e) {} finally { setIsLoaded(true); }
  }, []);

  useEffect(() => { if (isLoaded) localStorage.setItem('gharelu-favorites', JSON.stringify(favorites)); }, [favorites, isLoaded]);
  useEffect(() => { if (isLoaded) localStorage.setItem('gharelu-read-remedy-ids', JSON.stringify(readRemedyIds)); }, [readRemedyIds, isLoaded]);

  const latestRemedies = useMemo(() => [...allRemedies].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 5), [allRemedies]);
  const unreadRemedies = useMemo(() => latestRemedies.filter(r => !readRemedyIds.includes(r.id)), [latestRemedies, readRemedyIds]);
  const hasNotifications = unreadRemedies.length > 0 || privateAnswers.length > 0 || socialNotifications.length > 0;

  const handleSelectCategory = (id: string) => {
    setSelectedCategoryId(id); setIsPostsView(false); setSelectedIllnessId(null); setSelectedRemedyId(null); setIsDetailView(false);
    window.history.pushState({ categoryId: id }, '', '/');
  };

  const handleGoHome = () => {
    setSelectedCategoryId(null); setIsPostsView(false); setSelectedIllnessId(null); setSelectedRemedyId(null); setIsDetailView(false);
    window.history.pushState({}, '', '/');
  };

  return (
    <div className={cn("min-h-screen flex flex-col transition-colors duration-500", theme === 'night' ? "bg-black text-white" : "bg-[#FDFBF7] text-foreground")}>
      <AppSplashScreen />
      <TopBar 
        lang={lang} theme={theme} onToggleLanguage={() => setLang(l => l === 'hi' ? 'en' : 'hi')} onToggleTheme={() => setTheme(t => t === 'cream' ? 'night' : 'cream')}
        onSelectRemedy={(id, cat) => { setSelectedCategoryId(cat); setSelectedRemedyId(id); setIsDetailView(true); }}
        onOpenFavorites={() => setIsFavoritesOpen(true)} onOpenNotifications={() => setIsNotificationsOpen(true)}
        hasFavorites={favorites.length > 0} hasNotifications={hasNotifications} allRemedies={allRemedies}
        isSidebarOpen={isSidebarOpen} onSidebarOpenChange={setIsSidebarOpen} onOpenSearch={() => setIsSearchOpen(true)}
        isSearchOpen={isSearchOpen} onCloseSearch={() => setIsSearchOpen(false)}
        onOpenSidebar={() => setIsSidebarOpen(true)}
      />
      
      <main className="flex-1 w-full pt-20 pb-24">
        {isPostsView ? (
          <div className="max-w-2xl mx-auto px-6">
            <PostFeed lang={lang} theme={theme} favorites={favorites} onToggleFavorite={id => setFavorites(f => f.includes(id) ? f.filter(x => x !== id) : [...f, id])} />
          </div>
        ) : selectedCategoryId ? (
          <div className="max-w-2xl mx-auto px-6">
            <CategoryDetailView 
              categoryId={selectedCategoryId} lang={lang} theme={theme} onBack={() => handleGoHome()} 
              favorites={favorites} onToggleFavorite={id => setFavorites(f => f.includes(id) ? f.filter(x => x !== id) : [...f, id])}
              initialRemedyId={selectedRemedyId} initialIllnessId={selectedIllnessId}
              onSelectRemedyId={id => { setSelectedRemedyId(id); setIsDetailView(!!id); }}
              onSelectIllnessId={setSelectedIllnessId} allRemedies={allRemedies}
            />
          </div>
        ) : (
          <HomeView lang={lang} theme={theme} onSelectCategory={handleSelectCategory} allRemedies={allRemedies} announcementSettings={announcementSettings} />
        )}
      </main>

      <FavoritesOverlay 
        isOpen={isFavoritesOpen} onClose={() => setIsFavoritesOpen(false)} lang={lang} theme={theme} favorites={favorites}
        onSelectRemedy={(id, cat) => { 
          if (id.startsWith('post:')) { 
            setIsPostsView(true); 
            setIsFavoritesOpen(false); 
            window.history.pushState(null, '', `/?remedyId=${id}`);
          } else { 
            setSelectedCategoryId(cat); 
            setSelectedRemedyId(id); 
            setIsDetailView(true); 
            setIsFavoritesOpen(false); 
          }
        }}
        allRemedies={allRemedies} allPosts={livePosts} onToggleFavorite={id => setFavorites(f => f.filter(x => x !== id))}
      />

      <NotificationsOverlay 
        isOpen={isNotificationsOpen} onClose={() => setIsNotificationsOpen(false)} lang={lang} theme={theme}
        unreadRemedies={unreadRemedies} onMarkAsRead={id => setReadRemedyIds(p => [...p, id])}
        onSelectRemedy={(id, cat) => { setSelectedCategoryId(cat); setSelectedRemedyId(id); setIsDetailView(true); setIsNotificationsOpen(false); }}
        privateAnswers={privateAnswers} socialNotifications={socialNotifications} db={db}
        onSelectPost={(id) => { 
          setIsPostsView(true); 
          setIsNotificationsOpen(false); 
          window.history.pushState(null, '', `/?remedyId=post:${id}&openComments=true`);
        }}
      />
      <BottomNav lang={lang} theme={theme} currentView={isPostsView ? 'posts' : !selectedCategoryId ? 'home' : 'details'} onViewChange={v => v === 'home' ? handleGoHome() : setIsPostsView(true)} onOpenSearch={() => setIsSearchOpen(true)} />
    </div>
  );
}

export default function GhareluUpayApp() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FDFBF7]" />}>
      <AppErrorBoundary><GhareluUpayAppContent /></AppErrorBoundary>
    </Suspense>
  );
}
