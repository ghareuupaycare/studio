'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Check, X, Trash2, Heart, MessageSquare, AlertTriangle, 
  ShieldAlert, EyeOff, MessageCircle, Sparkles, Loader2, Search, Send
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFirestore } from '@/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  updateDoc, doc, deleteDoc, serverTimestamp, limit
} from 'firebase/firestore';
import { Post, Comment, addComment } from '@/lib/post-manager';
import { useToast } from '@/hooks/use-toast';

interface AdminPostManagerProps {
  db: any;
  isNight?: boolean;
}

export const AdminPostManager = ({ db, isNight = false }: AdminPostManagerProps) => {
  const { toast } = useToast();
  const [tab, setTab] = useState<'pending' | 'approved' | 'flagged'>('pending');
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!db) return;
    setIsLoading(true);
    
    // Simplified query to bypass composite index requirements
    const q = query(
      collection(db, 'posts'),
      where('status', '==', tab),
      limit(100)
    );

    const unsub = onSnapshot(q, (snap) => {
      // Sort client-side to avoid index error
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

  const updateStatus = async (id: string, status: 'approved' | 'flagged' | 'hidden') => {
    try {
      await updateDoc(doc(db, 'posts', id), { status });
      toast({ title: `Post ${status}` });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const deletePost = async (id: string) => {
    if (!confirm("Delete this post?")) return;
    try {
      await deleteDoc(doc(db, 'posts', id));
      toast({ title: "Post Deleted" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const postAsVaidya = async (postId: string) => {
    const text = replyText[postId];
    if (!text?.trim()) return;
    try {
      await addComment(db, postId, { uniqueId: 'admin_vaidya', displayName: 'Vaidya Ji' }, text, true);
      setReplyText(prev => ({...prev, [postId]: ''}));
      toast({ title: "Comment Posted as Vaidya Ji" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
  };

  const cardClass = cn(
    "p-6 rounded-[2.5rem] border-2 shadow-xl mb-6",
    isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/10"
  );

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500 pb-20">
      <Card className={cardClass}>
        <div className="flex flex-wrap gap-2 mb-8">
          {(['pending', 'approved', 'flagged'] as const).map(t => (
            <Button 
              key={t}
              onClick={() => setTab(t)}
              variant={tab === t ? 'default' : 'outline'}
              className={cn("rounded-xl h-10 px-6 font-black uppercase text-[11px] tracking-widest", tab === t && "bg-accent text-white border-none")}
            >
              {t === 'pending' && <Clock className="w-4 h-4 mr-2" />}
              {t === 'approved' && <Check className="w-4 h-4 mr-2" />}
              {t === 'flagged' && <AlertTriangle className="w-4 h-4 mr-2" />}
              {t === 'pending' ? 'Pending' : t === 'approved' ? 'Approved' : 'Flagged'}
            </Button>
          ))}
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
                <div className="flex gap-1">
                  {tab === 'pending' && (
                    <Button onClick={() => updateStatus(post.id, 'approved')} className="bg-emerald-600 hover:bg-emerald-700 h-9 w-9 p-0 rounded-full"><Check className="w-4 h-4" /></Button>
                  )}
                  {tab !== 'flagged' && (
                    <Button onClick={() => updateStatus(post.id, 'flagged')} variant="ghost" className="text-orange-500 hover:bg-orange-500/10 h-9 w-9 p-0 rounded-full"><AlertTriangle className="w-4 h-4" /></Button>
                  )}
                  <Button onClick={() => deletePost(post.id)} variant="ghost" className="text-red-500 hover:bg-red-500/10 h-9 w-9 p-0 rounded-full"><Trash2 className="w-4 h-4" /></Button>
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

              {tab === 'approved' && (
                <div className="pt-4 border-t border-white/5 space-y-3">
                  <div className="flex items-center gap-2 px-2">
                    <Sparkles className="w-4 h-4 text-accent" />
                    <span className="text-[10px] font-black uppercase text-accent tracking-widest">Post as Vaidya Ji</span>
                  </div>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Type official reply..." 
                      className="rounded-xl h-11 bg-black/20 border-white/5" 
                      value={replyText[post.id] || ''}
                      onChange={e => setReplyText(prev => ({...prev, [post.id]: e.target.value}))}
                    />
                    <Button onClick={() => postAsVaidya(post.id)} className="bg-accent hover:bg-accent/90 rounded-xl h-11 px-6"><Send className="w-4 h-4" /></Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

const Clock = ({ className }: { className?: string }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>;
