'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Check, X, Trash2, Heart, MessageSquare, AlertTriangle, 
  ShieldAlert, EyeOff, MessageCircle, Sparkles, Loader2, Search, Send, Clock, PlusCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFirestore } from '@/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  updateDoc, doc, deleteDoc, serverTimestamp, limit
} from 'firebase/firestore';
import { Post, Comment, addComment, setPostStatus, deletePost, createPost } from '@/lib/post-manager';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface AdminPostManagerProps {
  db: any;
  isNight?: boolean;
}

export const AdminPostManager = ({ db, isNight = false }: AdminPostManagerProps) => {
  const { toast } = useToast();
  const [tab, setTab] = useState<'pending' | 'approved' | 'flagged' | 'hidden'>('pending');
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  
  // Compose As Vaidya Ji State
  const [isComposing, setIsComposing] = useState(false);
  const [vaidyaText, setVaidyaText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!db) return;
    setIsLoading(true);
    
    const q = query(
      collection(db, 'posts'),
      where('status', '==', tab),
      limit(100)
    );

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

  const handleComposeVaidya = async () => {
    if (!vaidyaText.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await createPost(db, { uniqueId: 'admin_vaidya', displayName: 'वैद्य जी' }, vaidyaText, [], true);
      setVaidyaText('');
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
    "rounded-xl h-10 px-6 font-black uppercase text-[11px] tracking-widest transition-all",
    active 
      ? "bg-accent text-white border-none shadow-lg" 
      : (isNight ? "border-white/10 text-zinc-400 hover:bg-white/5" : "border-primary/10 text-primary/60 hover:bg-primary/5")
  );

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500 pb-20">
      <Card className={cardClass}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap gap-2">
            {(['pending', 'approved', 'flagged', 'hidden'] as const).map(t => (
              <Button 
                key={t}
                onClick={() => setTab(t)}
                variant="outline"
                className={tabBtnClass(tab === t)}
              >
                {t === 'pending' && <Clock className="w-4 h-4 mr-2" />}
                {t === 'approved' && <Check className="w-4 h-4 mr-2" />}
                {t === 'flagged' && <AlertTriangle className="w-4 h-4 mr-2" />}
                {t === 'hidden' && <EyeOff className="w-4 h-4 mr-2" />}
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </Button>
            ))}
          </div>

          <Dialog open={isComposing} onOpenChange={setIsComposing}>
            <DialogTrigger asChild>
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-10 px-6 font-bold gap-2">
                <PlusCircle className="w-4 h-4" /> वैद्य जी के नाम से पोस्ट
              </Button>
            </DialogTrigger>
            <DialogContent className={cn("max-w-md rounded-[2rem]", isNight ? "bg-zinc-900 text-white" : "bg-white")}>
              <DialogHeader><DialogTitle>वैद्य जी संदेश साझा करें</DialogTitle></DialogHeader>
              <div className="space-y-4 pt-4">
                <Textarea 
                  placeholder="अपना स्वास्थ्य संदेश यहाँ लिखें..." 
                  className="min-h-[150px] rounded-2xl" 
                  value={vaidyaText}
                  onChange={e => setVaidyaText(e.target.value)}
                />
                <Button onClick={handleComposeVaidya} disabled={isSubmitting || !vaidyaText.trim()} className="w-full bg-accent text-white h-12 rounded-xl font-black uppercase">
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
                  <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-white font-bold">{post.authorName ? post.authorName[0] : 'U'}</div>
                  <div>
                    <h4 className="font-bold text-sm">@{post.authorId} — {post.authorName}</h4>
                    <p className="text-[10px] opacity-40 uppercase font-black tracking-widest">{post.timestamp ? new Date(post.timestamp.toMillis()).toLocaleString() : ''}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {tab !== 'approved' && (
                    <Button onClick={() => handleUpdateStatus(post.id, 'approved')} className="bg-emerald-600 hover:bg-emerald-700 h-9 w-9 p-0 rounded-full"><Check className="w-4 h-4" /></Button>
                  )}
                  {tab !== 'hidden' && (
                    <Button onClick={() => handleUpdateStatus(post.id, 'hidden')} variant="ghost" className="text-zinc-500 hover:bg-zinc-500/10 h-9 w-9 p-0 rounded-full"><EyeOff className="w-4 h-4" /></Button>
                  )}
                  {tab !== 'flagged' && (
                    <Button onClick={() => handleUpdateStatus(post.id, 'flagged')} variant="ghost" className="text-orange-500 hover:bg-orange-500/10 h-9 w-9 p-0 rounded-full"><AlertTriangle className="w-4 h-4" /></Button>
                  )}
                  <Button onClick={() => handleDelete(post.id)} variant="ghost" className="text-red-500 hover:bg-red-500/10 h-9 w-9 p-0 rounded-full"><Trash2 className="w-4 h-4" /></Button>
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
