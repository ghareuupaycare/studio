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

/**
 * Simple Error Boundary to catch render crashes and prevent white screen.
 */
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
          <button 
            onClick={() => window.location.reload()} 
            className="bg-[#14532D] text-white px-8 py-3 rounded-full font-bold shadow-lg active:scale-95 transition-all"
          >
            पेज रिफ्रेश करें
          </button>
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
  const [isLoaded, setIsLoaded] = useState(false);

  const [announcementSettings, setAnnouncementSettings] = useState<AnnouncementSettings | null>(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const initialDeepLinkProcessed = useRef(false);

  const allRemedies = useMemo(() => [...STATIC_REMEDIES, ...liveRecipes], [liveRecipes]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      try {
        const state = event.state || {};
        setSelectedCategoryId(state.categoryId || null);
        setSelectedIllnessId(state.illnessId || null);
        setSelectedRemedyId(state.remedyId || null);
        setIsPostsView(state.view === 'posts');
        setIsDetailView(!!state.remedyId);
        setIsSearchOpen(state.overlay === 'search');
        setIsFavoritesOpen(state.overlay === 'favorites');
        setIsNotificationsOpen(state.overlay === 'notifications');
        setIsSidebarOpen(state.overlay === 'sidebar');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) {}
    };
    window.addEventListener('popstate', handlePopState);
    if (isLoaded && (!window.history.state || window.history.state.categoryId === undefined)) {
      window.history.replaceState({ categoryId: null, illnessId: null, remedyId: null, view: 'home', overlay: null }, '', '/');
    }
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isLoaded]);

  useEffect(() => {
    if (isLoaded && urlRemedyId && !initialDeepLinkProcessed.current) {
      if (urlRemedyId.startsWith('post:')) {
        setIsPostsView(true);
        initialDeepLinkProcessed.current = true;
      } else {
        const remedy = allRemedies.find(r => r.id === urlRemedyId);
        if (remedy) {
          initialDeepLinkProcessed.current = true;
          window.history.replaceState({ categoryId: null, illnessId: null, remedyId: null, overlay: null }, '', '/');
          window.history.pushState({ categoryId: remedy.categoryId, illnessId: null, remedyId: null, overlay: null }, '', '/');
          window.history.pushState({ categoryId: remedy.categoryId, illnessId: remedy.illnessId, remedyId: null, overlay: null }, '', '/');
          window.history.pushState({ categoryId: remedy.categoryId, illnessId: remedy.illnessId, remedyId: remedy.id, overlay: null }, '', `?remedyId=${remedy.id}`);
          setSelectedCategoryId(remedy.categoryId);
          setSelectedIllnessId(remedy.illnessId);
          setSelectedRemedyId(remedy.id);
          setIsDetailView(true);
        }
      }
    }
  }, [urlRemedyId, allRemedies, isLoaded]);

  useEffect(() => {
    if (!db) return;
    
    const unsubRecipes = onSnapshot(query(collection(db, 'recipes'), orderBy('timestamp', 'desc')), (snapshot) => {
      setLiveRecipes(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          serialNumber: "Live",
          name: data.remedyTitle,
          diseaseName: data.diseaseName,
          illnessId: data.diseaseName?.en?.toLowerCase().replace(/\s+/g, '_') || 'live',
          categoryId: data.mainCategory?.en?.toLowerCase().replace(/\s+/g, '_') || 'live',
          mainCategory: data.mainCategory,
          introduction: data.introduction,
          doses: data.doses || [],
          ingredients: data.ingredients,
          preparation: data.preparation,
          usage: data.usage,
          dietEat: data.dietEat,
          dietAvoid: data.dietAvoid,
          routine: data.routine,
          safetyAdvice: data.safetyAdvice,
          disclaimer: { hi: "", en: "" },
          keywords: data.keywords || [],
          timestamp: data.timestamp?.toMillis() || Date.now(),
          image: data.image
        } as Remedy;
      }));
    });

    const unsubPosts = onSnapshot(query(
      collection(db, 'posts'), 
      where('status', 'in', ['approved', 'pending']), 
      limit(100)
    ), (snapshot) => {
      setLivePosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post)));
    });

    // REPLIES LISTENER: Live sync for Vaidya Ji answers
    // Simplified query to avoid composite index issues. Filtering isRead/hasAnswer on client.
    const myChatId = getChatUserId();
    const unsubAnswers = onSnapshot(query(
      collection(db, 'questions'),
      where('userId', '==', myChatId)
    ), (snapshot) => {
      const filtered = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((q: any) => q.hasAnswer && !q.isRead);
      setPrivateAnswers(filtered);
    });

    const unsubAnnounce = listenToAnnouncement(db, setAnnouncementSettings);
    return () => { unsubRecipes(); unsubPosts(); unsubAnswers(); unsubAnnounce(); };
  }, [db]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    // SAFE STARTUP: Wrapped in try-catch to prevent fatal crash if localStorage is corrupt
    try {
      const savedFavs = localStorage.getItem('gharelu-favorites');
      if (savedFavs) {
        const parsed = JSON.parse(savedFavs);
        if (Array.isArray(parsed)) setFavorites(parsed);
      }
      
      const savedReadIds = localStorage.getItem('gharelu-read-remedy-ids');
      if (savedReadIds) {
        const parsed = JSON.parse(savedReadIds);
        if (Array.isArray(parsed)) setReadRemedyIds(parsed);
      }
    } catch (err) {
      console.error("LocalStorage load error:", err);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => { if (isLoaded) localStorage.setItem('gharelu-favorites', JSON.stringify(favorites)); }, [favorites, isLoaded]);
  useEffect(() => { if (isLoaded) localStorage.setItem('gharelu-read-remedy-ids', JSON.stringify(readRemedyIds)); }, [readRemedyIds, isLoaded]);

  const latestFiveRemedies = useMemo(() => {
    const sorted = [...allRemedies].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    return sorted.slice(0, 5);
  }, [allRemedies]);

  const unreadRemedies = useMemo(() => {
    return latestFiveRemedies.filter(r => !readRemedyIds.includes(r.id));
  }, [latestFiveRemedies, readRemedyIds]);

  const hasNewNotifications = unreadRemedies.length > 0 || privateAnswers.length > 0;

  const handleSelectCategory = (id: string) => {
    setSelectedCategoryId(id); setIsPostsView(false); setSelectedIllnessId(null); setSelectedRemedyId(null); setIsDetailView(false);
    window.history.pushState({ categoryId: id, illnessId: null, remedyId: null, view: 'home', overlay: null }, '', '/');
  };

  const handleGoHome = () => {
    setSelectedCategoryId(null); setIsPostsView(false); setSelectedIllnessId(null); setSelectedRemedyId(null); setIsDetailView(false);
    window.history.pushState({ categoryId: null, illnessId: null, remedyId: null, view: 'home', overlay: null }, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoPosts = () => {
    setIsPostsView(true); setSelectedCategoryId(null); setSelectedIllnessId(null); setSelectedRemedyId(null); setIsDetailView(false);
    window.history.pushState({ categoryId: null, illnessId: null, remedyId: null, view: 'posts', overlay: null }, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isLoaded) return <div className="min-h-screen bg-[#FDFBF7]" />;

  return (
    <div className={cn("min-h-screen flex flex-col transition-colors duration-500", theme === 'night' ? "bg-black text-white" : "bg-[#FDFBF7] text-foreground")}>
      <AppSplashScreen />
      <TopBar 
        lang={lang} theme={theme} onToggleLanguage={() => setLang(prev => prev === 'hi' ? 'en' : 'hi')} onToggleTheme={() => setTheme(prev => prev === 'cream' ? 'night' : 'cream')} 
        onSelectRemedy={(id, cat) => { setSelectedCategoryId(cat); setSelectedRemedyId(id); setIsDetailView(true); }} onOpenFavorites={() => setIsFavoritesOpen(true)} onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenSidebar={() => setIsSidebarOpen(true)} isSidebarOpen={isSidebarOpen} onSidebarOpenChange={open => setIsSidebarOpen(open)}
        hasFavorites={favorites.length > 0} hasNotifications={hasNewNotifications} allRemedies={allRemedies}
        onOpenSearch={() => setIsSearchOpen(true)} isSearchOpen={isSearchOpen} onCloseSearch={() => window.history.back()}
      />
      
      <main className={cn("flex-1 w-full relative pt-20 pb-24", theme === 'night' ? "bg-black" : "bg-[#FDFBF7]")}>
        <div className="w-full">
          {isPostsView ? (
            <div className="max-w-2xl mx-auto px-6">
              <PostFeed 
                lang={lang} 
                theme={theme} 
                favorites={favorites} 
                onToggleFavorite={id => setFavorites(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])}
              />
            </div>
          ) : selectedCategoryId ? (
            <div className="max-w-2xl mx-auto px-6">
              <CategoryDetailView 
                categoryId={selectedCategoryId} lang={lang} theme={theme} onBack={() => window.history.back()} 
                favorites={favorites} onToggleFavorite={id => setFavorites(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])} initialRemedyId={selectedRemedyId}
                initialIllnessId={selectedIllnessId} 
                onSelectRemedyId={id => { 
                  setSelectedRemedyId(id); 
                  setIsDetailView(!!id);
                  if (id) {
                    window.history.pushState({ categoryId: selectedCategoryId, illnessId: selectedIllnessId, remedyId: id, view: 'home', overlay: null }, '', `?remedyId=${id}`);
                  }
                }}
                onSelectIllnessId={id => {
                  setSelectedIllnessId(id);
                  window.history.pushState({ categoryId: selectedCategoryId, illnessId: id, remedyId: null, view: 'home', overlay: null }, '', '/');
                }}
                allRemedies={allRemedies}
              />
            </div>
          ) : (
            <HomeView lang={lang} theme={theme} onSelectCategory={handleSelectCategory} allRemedies={allRemedies} announcementSettings={announcementSettings} />
          )}
        </div>
      </main>

      <FavoritesOverlay 
        isOpen={isFavoritesOpen} 
        onClose={() => setIsFavoritesOpen(false)} 
        lang={lang} 
        theme={theme} 
        favorites={favorites} 
        onSelectRemedy={(id, cat) => { 
          if (id.startsWith('post:')) {
            setIsPostsView(true);
            setIsFavoritesOpen(false);
          } else {
            setSelectedCategoryId(cat); setSelectedRemedyId(id); setIsDetailView(true); setIsFavoritesOpen(false); 
          }
        }} 
        allRemedies={allRemedies}
        allPosts={livePosts}
        onToggleFavorite={id => setFavorites(prev => prev.filter(x => x !== id))}
      />
      <NotificationsOverlay 
        isOpen={isNotificationsOpen} 
        onClose={() => setIsNotificationsOpen(false)} 
        lang={lang} 
        theme={theme} 
        unreadRemedies={unreadRemedies} 
        onMarkAsRead={id => setReadRemedyIds(prev => [...prev, id])} 
        onSelectRemedy={(id, cat) => { 
          setSelectedCategoryId(cat); 
          setSelectedRemedyId(id); 
          setIsDetailView(true); 
          setIsNotificationsOpen(false); 
        }} 
        privateAnswers={privateAnswers} 
        db={db} 
      />
      <BottomNav lang={lang} theme={theme} currentView={isPostsView ? 'posts' : !selectedCategoryId ? 'home' : 'details'} onViewChange={v => v === 'home' ? handleGoHome() : handleGoPosts()} onOpenSearch={() => setIsSearchOpen(true)} enableScrollHide={isDetailView} />
    </div>
  );
}

export default function GhareluUpayApp() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FDFBF7]" />}>
      <AppErrorBoundary>
        <GhareluUpayAppContent />
      </AppErrorBoundary>
    </Suspense>
  );
}
