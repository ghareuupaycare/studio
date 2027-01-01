'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Check, X, Heart, MessageSquare, AlertTriangle, 
  ShieldAlert, EyeOff, MessageCircle, Sparkles, Loader2, Search, Send, Clock, PlusCircle, Paperclip, MoreVertical, Eye
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFirestore } from '@/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  updateDoc, doc, deleteDoc, serverTimestamp, limit
} from 'firebase/firestore';
import { Post, Comment, addComment, setPostStatus, deletePost, createPost, compressImage, togglePinComment, deleteComment, setCommentStatus } from '@/lib/post-manager';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from '@/components/ui/scroll-area';

// Local SVG components to bypass Lucide-React HMR instantiation errors
const PinIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <line x1="12" y1="17" x2="12" y2="22" />
    <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.79-.9A.5.5 0 0 1 16 12.1V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v7.1a.5.5 0 0 1-.1.41l-1.79.9A2 2 0 0 0 5 15.24V17z" />
  </svg>
);

const TrashIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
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
  
  // Manage Comments Dialog State
  const [selectedPostForComments, setSelectedPostForComments] = useState<Post | null>(null);
  const [postComments, setPostComments] = useState<Comment[]>([]);

  // Compose As Vaidya Ji State
  const [isComposing, setIsComposing] = useState(false);
  const [vaidyaText, setVaidyaText] = useState('');
  const [vaidyaPhotos, setVaidyaPhotos] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Global counts for red dots
  useEffect(() => {
    if (!db) return;
    const unsubP = onSnapshot(query(collection(db, 'posts'), where('status', '==', 'pending')), (snap) => setPendingCount(snap.size));
    const unsubF = onSnapshot(query(collection(db, 'posts'), where('status', '==', 'flagged')), (snap) => setFlaggedCount(snap.size));
    return () => { unsubP(); unsubF(); };
  }, [db]);

  useEffect(() => {
    if (!db) return;
    setIsLoading(true);
    
    const q = tab === 'vaidya'
      ? query(collection(db, 'posts'), where('authorId', '==', 'admin_vaidya'), limit(100))
      : query(collection(db, 'posts'), where('status', '==', tab), limit(100));

    const unsub = onSnapshot(q, (snap) => {
      const fetchedPosts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post))
        .sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));
      setPosts(fetchedPosts);
      setIsLoading(false);
    });

    return unsub;
  }, [db, tab]);

  // Load comments when a post is selected for management
  // Client-side sorting used to avoid Firestore indexing requirements for complex queries
  useEffect(() => {
    const pid = selectedPostForComments?.id;
    if (!pid || !db) {
      setPostComments([]);
      return;
    }
    
    // Fetch comments by postId without orderBy to ensure reliability
    const q = query(
      collection(db, 'comments'), 
      where('postId', '==', pid)
    );

    const unsub = onSnapshot(q, (snap) => {
      const fetched = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Comment));
      setPostComments(fetched);
    }, (err) => {
      console.error("Comments listener error:", err);
    });
    return unsub;
  }, [selectedPostForComments?.id, db]);

  // Sync selectedPostForComments if the post doc updates in the main list
  useEffect(() => {
    if (selectedPostForComments) {
      const updated = posts.find(p => p.id === selectedPostForComments.id);
      if (updated && JSON.stringify(updated) !== JSON.stringify(selectedPostForComments)) {
        setSelectedPostForComments(updated);
      }
    }
  }, [posts, selectedPostForComments]);

  // Deriving sorted comments for display
  const sortedComments = useMemo(() => {
    const list = [...postComments];
    const pinnedId = selectedPostForComments?.pinnedCommentId;
    
    list.sort((a, b) => {
      // Pinned comment always at the very top
      if (a.id === pinnedId) return -1;
      if (b.id === pinnedId) return 1;
      
      const tA = a.timestamp?.toMillis?.() || 0;
      const tB = b.timestamp?.toMillis?.() || 0;
      return tA - tB;
    });
    
    return list;
  }, [postComments, selectedPostForComments?.pinnedCommentId]);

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
      setVaidyaText(''); setVaidyaPhotos([]); setIsComposing(false);
      toast({ title: "Post Published as वैद्य जी" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); }
    finally { setIsSubmitting(false); }
  };

  const cardClass = cn("p-6 rounded-[2.5rem] border-2 shadow-xl mb-6", isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/10");
  const tabBtnClass = (active: boolean) => cn("rounded-xl h-10 px-4 sm:px-6 font-black uppercase text-[10px] tracking-widest transition-all", active ? "bg-accent text-white border-none shadow-lg scale-95" : (isNight ? "border-white/10 text-zinc-400" : "border-primary/10 text-primary/60"));

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500 pb-20">
      <Card className={cardClass}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap gap-2">
            {(['pending', 'approved', 'flagged', 'hidden', 'vaidya'] as const).map(t => (
              <div key={t} className="relative">
                {((t === 'pending' && pendingCount > 0) || (t === 'flagged' && flaggedCount > 0)) && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3 z-10">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border border-white"></span>
                  </span>
                )}
                <Button onClick={() => setTab(t)} variant="outline" className={tabBtnClass(tab === t)}>
                  {t === 'pending' && <Clock className="w-4 h-4 mr-2 hidden sm:inline" />}
                  {t === 'vaidya' ? 'वैद्य जी पोस्ट' : t.charAt(0).toUpperCase() + t.slice(1)}
                </Button>
              </div>
            ))}
          </div>

          <Dialog open={isComposing} onOpenChange={setIsComposing}>
            <DialogTrigger asChild><Button className="bg-emerald-600 text-white rounded-xl h-10 px-6 font-bold gap-2"><PlusCircle className="w-4 h-4" /> वैद्य जी पोस्ट</Button></DialogTrigger>
            <DialogContent className={cn("max-w-md rounded-[2.5rem]", isNight ? "bg-zinc-900 text-white" : "bg-white")}>
              <DialogHeader><DialogTitle className="text-xl font-headline font-black">वैद्य जी संदेश साझा करें</DialogTitle></DialogHeader>
              <div className="space-y-6 pt-4">
                <Textarea placeholder="अपना स्वास्थ्य संदेश यहाँ लिखें..." className="min-h-[150px] rounded-[2rem] border-2" value={vaidyaText} onChange={e => setVaidyaText(e.target.value)} />
                <label className="cursor-pointer flex items-center gap-2 text-accent border-2 border-dashed border-accent/30 p-4 rounded-xl font-bold text-xs">
                  <input type="file" accept="image/*" multiple hidden onChange={handleVaidyaPhotoSelect} />
                  <Paperclip className="w-4 h-4" /> फोटो जोड़ें (Max 2)
                </label>
                {vaidyaPhotos.length > 0 && <div className="flex gap-2">{vaidyaPhotos.map((p, i) => <img key={i} src={p} className="w-16 h-16 rounded-xl object-cover" />)}</div>}
                <Button onClick={handleComposeVaidya} disabled={isSubmitting || !vaidyaText.trim()} className="w-full bg-accent text-white h-14 rounded-2xl font-black uppercase tracking-widest shadow-xl">
                  {isSubmitting ? <Loader2 className="animate-spin" /> : "लाइव पब्लिश करें"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="space-y-6">
          {isLoading ? <div className="py-20 text-center opacity-30"><Loader2 className="w-10 h-10 animate-spin mx-auto" /></div> : 
          posts.length === 0 ? <div className="py-20 text-center opacity-20 italic">No posts here</div> : 
          posts.map(post => (
            <div key={post.id} className={cn("p-6 rounded-[2rem] border-2 space-y-4", isNight ? "bg-white/5 border-white/5" : "bg-primary/5 border-primary/5")}>
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-white font-bold", post.authorId === 'admin_vaidya' ? "bg-accent" : "bg-primary/40")}>{post.authorName ? post.authorName[0] : 'U'}</div>
                  <div>
                    <h4 className={cn("font-bold text-sm", post.authorId === 'admin_vaidya' && "text-accent")}>@{post.authorId} — {post.authorName}</h4>
                    <p className="text-[10px] opacity-40 font-black uppercase">{post.timestamp ? new Date(post.timestamp.toMillis()).toLocaleString() : ''} {post.edited && '(Edited)'}</p>
                  </div>
                </div>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-9 w-9 rounded-full"><MoreVertical /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 rounded-xl font-bold">
                    {tab !== 'approved' && <DropdownMenuItem onClick={() => handleUpdateStatus(post.id, 'approved')}><Check className="w-4 h-4 mr-2" /> Approve</DropdownMenuItem>}
                    {tab !== 'flagged' && <DropdownMenuItem onClick={() => handleUpdateStatus(post.id, 'flagged')}><AlertTriangle className="w-4 h-4 mr-2" /> Flag / Report</DropdownMenuItem>}
                    {tab !== 'hidden' && <DropdownMenuItem onClick={() => handleUpdateStatus(post.id, 'hidden')}><EyeOff className="w-4 h-4 mr-2" /> Hide from Feed</DropdownMenuItem>}
                    
                    {/* TRIGGER DIALOG with delay to prevent pointer-events freeze issue between Dropdown and Dialog */}
                    <DropdownMenuItem 
                      onSelect={(e) => {
                        e.preventDefault();
                        setTimeout(() => setSelectedPostForComments(post), 50);
                      }}
                    >
                      <MessageSquare className="w-4 h-4 mr-2" /> Manage Comments ({post.counts?.comments || 0})
                    </DropdownMenuItem>

                    <DropdownMenuItem onClick={() => handleDelete(post.id)} className="text-red-500">
                      <TrashIcon className="w-4 h-4 mr-2" /> Delete Post
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <p className="text-sm font-medium leading-relaxed">{post.text}</p>
              {post.photos && <div className="flex gap-2 overflow-x-auto">{post.photos.map((p, i) => <img key={i} src={p} className="h-40 rounded-xl border-2 border-white/10" />)}</div>}
            </div>
          ))}
        </div>
      </Card>

      {/* Comments Management Dialog - KEPT AT ROOT LEVEL for stability */}
      <Dialog 
        open={!!selectedPostForComments} 
        onOpenChange={(open) => {
          if (!open) setSelectedPostForComments(null);
        }}
      >
        <DialogContent className={cn("max-w-2xl w-[95vw] rounded-[2.5rem] h-[80vh] flex flex-col p-0 overflow-hidden", isNight ? "bg-zinc-950 text-white border-white/10" : "bg-white")}>
          <div className="p-6 bg-primary/5 border-b border-white/5 flex items-center justify-between shrink-0">
            <div>
              <DialogTitle className="text-xl font-headline font-black">Manage Comments</DialogTitle>
              <p className="text-xs opacity-50 font-bold">Pin, hide and delete comments for this post</p>
            </div>
          </div>

          <ScrollArea className="flex-1 p-6">
            <div className="space-y-4 pb-10">
              {sortedComments.length === 0 ? (
                <div className="py-20 text-center flex flex-col items-center gap-3 opacity-30">
                  <MessageCircle className="w-10 h-10" />
                  <p className="italic font-bold">No comments yet</p>
                </div>
              ) : 
              sortedComments.map(comment => {
                const isPinned = selectedPostForComments?.pinnedCommentId === comment.id;
                const isHidden = comment.status === 'hidden';
                return (
                  <div key={comment.id} className={cn("p-4 rounded-2xl border-2 flex flex-col gap-3 transition-all", isPinned ? "border-accent/40 bg-accent/5" : (isHidden ? "opacity-50 grayscale border-dashed" : "border-primary/5 bg-white/5"))}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {isPinned && <PinIcon className="w-3 h-3 text-accent fill-current" />}
                        <span className={cn("text-[11px] font-black uppercase", comment.isVaidyaJi ? "text-accent" : "opacity-50")}>{comment.authorName}</span>
                        {isHidden && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-bold tracking-widest">HIDDEN</span>}
                      </div>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 rounded-full"><MoreVertical className="w-4 h-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44 rounded-xl font-bold">
                          <DropdownMenuItem onClick={() => togglePinComment(db, selectedPostForComments!.id, comment.id, selectedPostForComments!.pinnedCommentId)}>
                            <PinIcon className="w-4 h-4 mr-2" /> {isPinned ? 'Unpin' : 'Pin to Top'}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setCommentStatus(db, comment.id, isHidden ? 'visible' : 'hidden')}>
                            {isHidden ? <><Eye className="w-4 h-4 mr-2" /> Unhide</> : <><EyeOff className="w-4 h-4 mr-2" /> Hide Publicly</>}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => deleteComment(db, selectedPostForComments!.id, comment.id)} className="text-red-500">
                            <TrashIcon className="w-4 h-4 mr-2" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <p className="text-sm font-medium">{comment.text}</p>
                    <p className="text-[9px] opacity-30 font-bold uppercase">{comment.timestamp ? new Date(comment.timestamp.toMillis()).toLocaleString() : ''} {comment.edited && '(EDITED)'}</p>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
};