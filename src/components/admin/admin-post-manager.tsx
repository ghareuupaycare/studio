'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Check, X, Trash2, Heart, MessageSquare, AlertTriangle, 
  ShieldAlert, EyeOff, MessageCircle, Sparkles, Loader2, Search, Send, Clock, PlusCircle, Paperclip
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFirestore } from '@/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  updateDoc, doc, deleteDoc, serverTimestamp, limit
} from 'firebase/firestore';
import { Post, Comment, addComment, setPostStatus, deletePost, createPost, compressImage } from '@/lib/post-manager';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// Local TrashIcon component to avoid module factory errors in HMR
const TrashIcon = ({ className }: { className?: string }) => (
  <svg 
    viewBox="0 0 24 24" 
    width="24" 
    height="24" 
    stroke="currentColor" 
    strokeWidth="2" 
    fill="none" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
    <line x1="10" y1="11" x2="10" y2="17"></line>
    <line x1="14" y1="11" x2="14" y2="17"></line>
  </svg>
);

interface AdminPostManagerProps {
  db: any;
  isNight?: boolean;
}

export const AdminPostManager = ({ db, isNight = false }: AdminPostManagerProps) => {
  const { toast } = useToast();
  const [tab, setTab] = useState<'pending' | 'approved' | 'flagged' | 'hidden' | 'vaidya'>('pending');
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [flaggedCount, setFlaggedCount] = useState(0);
  
  // Compose As Vaidya Ji State
  const [isComposing, setIsComposing] = useState(false);
  const [vaidyaText, setVaidyaText] = useState('');
  const [vaidyaPhotos, setVaidyaPhotos] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Global pending count for red dot
  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'posts'), where('status', '==', 'pending'));
    return onSnapshot(q, (snap) => setPendingCount(snap.size));
  }, [db]);

  // Global flagged count for red dot
  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'posts'), where('status', '==', 'flagged'));
    return onSnapshot(q, (snap) => setFlaggedCount(snap.size));
  }, [db]);

  useEffect(() => {
    if (!db) return;
    setIsLoading(true);
    
    const q = tab === 'vaidya'
      ? query(collection(db, 'posts'), where('authorId', '==', 'admin_vaidya'), limit(100))
      : query(collection(db, 'posts'), where('status', '==', tab), limit(100));

    const unsub = onSnapshot(q, (snap) => {
      const fetchedPosts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post))
        .sort((a, b) => {
          const timeA = a.timestamp?.toMillis() || 0;
          const timeB = b.timestamp?.toMillis() || 0;
          return timeB - timeA;
        });
      setPosts(fetchedPosts);
      setIsLoading(false);
    }, (error) => {
      console.error("Post manager sync error:", error);
      setIsLoading(false);
    });

    return unsub;
  }, [db, tab]);

  const handleUpdateStatus = async (id: string, status: any) => {
    try {
      await setPostStatus(db, id, status);
      toast({ title: `Post marked as ${status}` });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this post permanently?")) return;
    try {
      await deletePost(db, id);
      toast({ title: "Post Deleted" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const handleVaidyaPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    if (vaidyaPhotos.length + files.length > 2) {
      toast({ variant: "destructive", title: "Max 2 photos allowed" });
      return;
    }
    const compressed = [];
    for (let i = 0; i < files.length; i++) {
      const b64 = await compressImage(files[i]);
      compressed.push(b64);
    }
    setVaidyaPhotos(prev => [...prev, ...compressed]);
  };

  const handleComposeVaidya = async () => {
    if (!vaidyaText.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await createPost(db, { uniqueId: 'admin_vaidya', displayName: 'वैद्य जी' }, vaidyaText, vaidyaPhotos, true);
      setVaidyaText('');
      setVaidyaPhotos([]);
      setIsComposing(false);
      toast({ title: "Post Published as वैद्य जी" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardClass = cn(
    "p-6 rounded-[2.5rem] border-2 shadow-xl mb-6",
    isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/10"
  );

  const tabBtnClass = (active: boolean) => cn(
    "rounded-xl h-10 px-4 sm:px-6 font-black uppercase text-[10px] sm:text-[11px] tracking-widest transition-all",
    active 
      ? "bg-accent text-white border-none shadow-lg scale-95" 
      : (isNight ? "border-white/10 text-zinc-400 hover:bg-white/5" : "border-primary/10 text-primary/60 hover:bg-primary/5")
  );

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500 pb-20">
      <Card className={cardClass}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap gap-2">
            {(['pending', 'approved', 'flagged', 'hidden', 'vaidya'] as const).map(t => {
              const showDot = (t === 'pending' && pendingCount > 0) || (t === 'flagged' && flaggedCount > 0);
              return (
                <div key={t} className="relative">
                  {showDot && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3 z-10">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border border-white"></span>
                    </span>
                  )}
                  <Button 
                    onClick={() => setTab(t)}
                    variant="outline"
                    className={tabBtnClass(tab === t)}
                  >
                    {t === 'pending' && <Clock className="w-4 h-4 mr-2 hidden sm:inline" />}
                    {t === 'approved' && <Check className="w-4 h-4 mr-2 hidden sm:inline" />}
                    {t === 'flagged' && <AlertTriangle className="w-4 h-4 mr-2 hidden sm:inline" />}
                    {t === 'hidden' && <EyeOff className="w-4 h-4 mr-2 hidden sm:inline" />}
                    {t === 'vaidya' && <Sparkles className="w-4 h-4 mr-2 hidden sm:inline" />}
                    {t === 'vaidya' ? 'वैद्य जी पोस्ट' : t.charAt(0).toUpperCase() + t.slice(1)}
                  </Button>
                </div>
              );
            })}
          </div>

          <Dialog open={isComposing} onOpenChange={setIsComposing}>
            <DialogTrigger asChild>
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-10 px-6 font-bold gap-2">
                <PlusCircle className="w-4 h-4" /> वैद्य जी पोस्ट
              </Button>
            </DialogTrigger>
            <DialogContent className={cn("max-w-md rounded-[2.5rem]", isNight ? "bg-zinc-900 text-white" : "bg-white")}>
              <DialogHeader><DialogTitle className="text-xl font-headline font-black">वैद्य जी संदेश साझा करें</DialogTitle></DialogHeader>
              <div className="space-y-6 pt-4">
                <Textarea 
                  placeholder="अपना स्वास्थ्य संदेश यहाँ लिखें..." 
                  className="min-h-[150px] rounded-[2rem] border-2 focus:ring-accent" 
                  value={vaidyaText}
                  onChange={e => setVaidyaText(e.target.value)}
                />
                
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <label className="cursor-pointer flex items-center gap-2 text-accent hover:bg-accent/10 px-4 py-2 rounded-xl transition-all border-2 border-dashed border-accent/30 font-bold text-xs">
                      <input type="file" accept="image/*" multiple hidden onChange={handleVaidyaPhotoSelect} />
                      <Paperclip className="w-4 h-4" /> फोटो जोड़ें
                    </label>
                    <span className="text-[10px] font-black uppercase opacity-40">Max 2 Photos</span>
                  </div>

                  {vaidyaPhotos.length > 0 && (
                    <div className="flex gap-3 px-1">
                      {vaidyaPhotos.map((p, i) => (
                        <div key={i} className="relative w-20 h-20 rounded-2xl overflow-hidden border-2 border-accent/20 shadow-md">
                          <img src={p} className="object-cover w-full h-full" alt="Preview" />
                          <button 
                            onClick={() => setVaidyaPhotos(prev => prev.filter((_, idx) => idx !== i))} 
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-lg"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Button 
                  onClick={handleComposeVaidya} 
                  disabled={isSubmitting || !vaidyaText.trim()} 
                  className="w-full bg-accent hover:bg-accent/90 text-white h-14 rounded-2xl font-black uppercase tracking-widest shadow-xl active:scale-95 transition-all"
                >
                  {isSubmitting ? <Loader2 className="animate-spin" /> : "लाइव पब्लिश करें"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="space-y-6">
          {isLoading ? (
            <div className="py-20 text-center opacity-30"><Loader2 className="w-10 h-10 animate-spin mx-auto" /></div>
          ) : posts.length === 0 ? (
            <div className="py-20 text-center opacity-20 italic">No posts in this section</div>
          ) : posts.map(post => (
            <div key={post.id} className={cn("p-6 rounded-[2rem] border-2 space-y-4", isNight ? "bg-white/5 border-white/5" : "bg-primary/5 border-primary/5")}>
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center text-white font-bold",
                    post.authorId === 'admin_vaidya' ? "bg-accent shadow-[0_0_10px_rgba(245,158,11,0.4)]" : "bg-primary/40"
                  )}>
                    {post.authorName ? post.authorName[0] : 'U'}
                  </div>
                  <div>
                    <h4 className={cn("font-bold text-sm", post.authorId === 'admin_vaidya' && "text-accent")}>
                      @{post.authorId} — {post.authorName}
                    </h4>
                    <p className="text-[10px] opacity-40 uppercase font-black tracking-widest">{post.timestamp ? new Date(post.timestamp.toMillis()).toLocaleString() : ''}</p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 shrink-0">
                  {tab !== 'approved' && (
                    <Button onClick={() => handleUpdateStatus(post.id, 'approved')} className="bg-emerald-600 hover:bg-emerald-700 h-9 w-9 p-0 rounded-full"><Check className="w-4 h-4" /></Button>
                  )}
                  {tab !== 'hidden' && (
                    <Button onClick={() => handleUpdateStatus(post.id, 'hidden')} variant="ghost" className="text-zinc-500 hover:bg-zinc-500/10 h-9 w-9 p-0 rounded-full"><EyeOff className="w-4 h-4" /></Button>
                  )}
                  {tab !== 'flagged' && (
                    <Button onClick={() => handleUpdateStatus(post.id, 'flagged')} variant="ghost" className="text-orange-500 hover:bg-orange-500/10 h-9 w-9 p-0 rounded-full"><AlertTriangle className="w-4 h-4" /></Button>
                  )}
                  <Button onClick={() => handleDelete(post.id)} variant="ghost" className="text-red-500 hover:bg-red-500/10 h-9 w-9 p-0 rounded-full"><TrashIcon className="w-4 h-4" /></Button>
                </div>
              </div>

              <p className="text-sm font-medium leading-relaxed">{post.text}</p>
              
              {post.photos && post.photos.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                  {post.photos.map((p, i) => (
                    <img key={i} src={p} className="h-40 w-auto rounded-xl border-2 border-white/10" />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};