'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, Image as ImageIcon, Send, Heart, MessageCircle, Share2, 
  Trash2, Edit3, X, Paperclip, MoreVertical, Sparkles, Loader2, Info, ThumbsUp, Pencil,
  ZoomIn, ZoomOut, Maximize2, AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useFirestore } from '@/firebase';
import { collection, query, where, orderBy, onSnapshot, limit, doc, updateDoc } from 'firebase/firestore';
import { 
  Post, Comment, createPost, compressImage, toggleLike, 
  toggleFavoritePost, addComment, deletePost, updatePost,
  deleteComment, updateComment, incrementShareCount
} from '@/lib/post-manager';
import { getStoredUser } from '@/lib/user-auth';
import { Language, Theme } from '@/app/page';
import { cn, toEnglishDigits } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { getChatUserId } from '@/lib/chat-sync';
import { UserProfileOverlay } from './user-profile-overlay';
import { useSearchParams } from 'next/navigation';

interface PostFeedProps {
  lang: Language;
  theme: Theme;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
}

export const PostFeed = ({ lang, theme, favorites, onToggleFavorite }: PostFeedProps) => {
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';
  const db = useFirestore();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const targetPostId = searchParams.get('remedyId')?.startsWith('post:') 
    ? searchParams.get('remedyId')?.split(':')[1] 
    : null;
  
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [zoomScale, setZoomScale] = useState(1);

  const postRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const currentUser = getStoredUser();
    setUser(currentUser);
    if (!db) return;

    const myId = currentUser?.uniqueId || getChatUserId();

    const q = query(
      collection(db, 'posts'),
      where('status', 'in', ['approved', 'pending']),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const fetchedPosts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post))
        .filter(post => post.status === 'approved' || post.authorId === myId)
        .sort((a, b) => {
          const timeA = a.timestamp?.toMillis() || 0;
          const timeB = b.timestamp?.toMillis() || 0;
          return timeB - timeA;
        });
      setPosts(fetchedPosts.slice(0, 50));
      setIsLoadingPosts(false);
    });

    return () => unsubscribe();
  }, [db]);

  useEffect(() => {
    if (!isLoadingPosts && targetPostId && postRefs.current[targetPostId]) {
      setTimeout(() => {
        postRefs.current[targetPostId!]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 500);
    }
  }, [isLoadingPosts, targetPostId]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    
    if (photos.length + files.length > 2) {
      toast({ variant: "destructive", title: isHindi ? "अधिकतम 2 फोटो" : "Max 2 photos" });
      return;
    }

    const compressed = [];
    for (let i = 0; i < files.length; i++) {
      const b64 = await compressImage(files[i]);
      compressed.push(b64);
    }
    setPhotos(prev => [...prev, ...compressed]);
  };

  const handleSubmit = async () => {
    if (!text.trim() || !db) return;
    setIsSubmitting(true);
    const guestLabel = isHindi ? 'अतिथि' : 'Guest';
    const finalAuthor = user || { uniqueId: getChatUserId(), displayName: guestLabel };

    try {
      await createPost(db, finalAuthor, text, photos);
      setText('');
      setPhotos([]);
      toast({ 
        title: isHindi ? "पोस्ट भेज दी गई!" : "Post Submitted!", 
        description: isHindi ? "अनुमोदन के बाद यह सार्वजनिक होगी।" : "It will be public after approval." 
      });

      const hasSeenPrompt = localStorage.getItem('gharelu_registration_prompt_shown');
      if (!user && !hasSeenPrompt) {
        setIsPromptOpen(true);
        localStorage.setItem('gharelu_registration_prompt_shown', 'true');
      }
    } catch (e) {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardClass = cn(
    "rounded-[2rem] border-2 shadow-sm mb-4 transition-all",
    isNight ? "bg-zinc-950 border-white/5 text-white" : "bg-white border-primary/5"
  );

  return (
    <div className="space-y-6 max-w-xl mx-auto pb-20 animate-in fade-in duration-500">
      <Card className={cn(cardClass, "p-5 border-accent/20")}>
        <div className="flex gap-3 items-start">
          <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-white shrink-0"><Plus /></div>
          <div className="flex-1 space-y-3">
            <Textarea 
              placeholder={isHindi ? "अपना अनुभव या स्वास्थ्य टिप साझा करें..." : "Share your experience or health tip..."}
              className={cn("min-h-[80px] border-none focus-visible:ring-0 text-[15px] p-0 bg-transparent resize-none", isNight ? "placeholder:text-zinc-600" : "")}
              value={text}
              onChange={e => setText(e.target.value)}
            />
            {photos.length > 0 && (
              <div className="flex gap-2">
                {photos.map((p, i) => (
                  <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-accent/20">
                    <img src={p} className="object-cover w-full h-full" />
                    <button onClick={() => setPhotos(prev => prev.filter((_, idx) => idx !== i))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5"><X className="w-3 h-3" /></button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between pt-2 border-t border-white/5">
              <label className="cursor-pointer p-2 hover:bg-accent/10 rounded-full transition-colors text-accent">
                <input type="file" accept="image/*" multiple hidden onChange={handlePhotoSelect} />
                <Paperclip className="w-5 h-5" />
              </label>
              <Button onClick={handleSubmit} disabled={isSubmitting || !text.trim()} className="bg-accent hover:bg-accent/90 text-white rounded-full px-6 h-9 font-black uppercase text-[11px] tracking-widest shadow-lg active:scale-95 transition-all">
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : (isHindi ? 'पोस्ट करें' : 'Post')}
              </Button>
            </div>
          </div>
        </div>
        <div className="mt-4 p-3 rounded-xl bg-primary/5 flex items-start gap-2 border border-dashed border-primary/20">
          <Info className="w-3 h-3 text-primary/40 mt-0.5 shrink-0" />
          <p className="text-[10px] leading-tight opacity-50 italic">
            {isHindi ? 'डिस्क्लेमर: यह व्यक्तिगत अनुभव है, इसे चिकित्सा गारंटी न समझें।' : 'Disclaimer: This is personal experience, not a medical guarantee.'}
          </p>
        </div>
      </Card>

      <div className="space-y-4">
        {isLoadingPosts ? (
          <div className="py-20 text-center opacity-30"><Loader2 className="w-10 h-10 animate-spin mx-auto" /></div>
        ) : posts.length === 0 ? (
          <div className="py-20 text-center opacity-30 italic">{isHindi ? 'अभी कोई पोस्ट नहीं है' : 'No posts yet'}</div>
        ) : posts.map(post => (
          <div key={post.id} ref={el => { postRefs.current[post.id] = el; }}>
            <PostCard 
              post={post} 
              user={user} 
              lang={lang} 
              theme={theme} 
              db={db} 
              favorites={favorites} 
              onToggleFavorite={onToggleFavorite}
              onPhotoClick={url => { setSelectedPhoto(url); setZoomScale(1); }}
            />
          </div>
        ))}
      </div>

      <UserProfileOverlay isOpen={isPromptOpen} onClose={() => setIsPromptOpen(false)} lang={lang} theme={theme} initialMode="prompt" />

      <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
        <DialogContent className={cn(
          "max-w-none w-full h-full p-0 bg-black/95 border-none flex flex-col items-center justify-center z-[300]",
          isNight ? "text-white" : "text-white"
        )}>
          <DialogTitle className="sr-only">Photo Viewer</DialogTitle>
          <DialogDescription className="sr-only">Viewing post photo in full screen with zoom.</DialogDescription>
          
          <div className="absolute top-4 right-4 flex gap-2 z-50">
            <Button variant="ghost" size="icon" onClick={() => setZoomScale(s => Math.min(s + 0.5, 3))} className="bg-white/10 hover:bg-white/20 rounded-full text-white"><ZoomIn /></Button>
            <Button variant="ghost" size="icon" onClick={() => setZoomScale(s => Math.max(s - 0.5, 0.5))} className="bg-white/10 hover:bg-white/20 rounded-full text-white"><ZoomOut /></Button>
            <Button variant="ghost" size="icon" onClick={() => setSelectedPhoto(null)} className="bg-white/10 hover:bg-white/20 rounded-full text-white"><X /></Button>
          </div>

          <div className="w-full h-full flex items-center justify-center overflow-auto p-4">
            {selectedPhoto && (
              <img 
                src={selectedPhoto} 
                className="max-w-full max-h-full transition-transform duration-300 ease-out" 
                style={{ transform: `scale(${zoomScale})` }}
                alt="Full View"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const PostCard = ({ post, user, lang, theme, db, favorites, onToggleFavorite, onPhotoClick }: any) => {
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';
  const { toast } = useToast();
  const [isLiked, setIsLiked] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [editingPost, setEditingPost] = useState<any>(null);
  const [editingComment, setEditingComment] = useState<any>(null);

  const currentUserId = user?.uniqueId || getChatUserId();
  const isAuthor = post.authorId === currentUserId;
  const isFavorite = favorites.includes(`post:${post.id}`);
  const guestLabel = isHindi ? 'अतिथि' : 'Guest';
  const authorName = post.authorName || guestLabel;

  const formattedDate = post.timestamp ? new Date(post.timestamp.toMillis()).toLocaleDateString(isHindi ? 'hi-IN' : 'en-US', { day: 'numeric', month: 'short' }) : '';

  useEffect(() => {
    if (db) {
      const likeRef = doc(db, 'post_interactions', `${currentUserId}_like_${post.id}`);
      const unsub = onSnapshot(likeRef, (snap) => setIsLiked(snap.exists()));
      return unsub;
    }
  }, [db, post.id, currentUserId]);

  const handleLike = async () => {
    await toggleLike(db, post.id, currentUserId);
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    const guestName = isHindi ? 'अतिथि' : 'Guest';
    const finalUser = user || { uniqueId: getChatUserId(), displayName: guestName };
    
    if (editingComment) {
      await updateComment(db, editingComment.id, commentText);
      setEditingComment(null);
    } else {
      await addComment(db, post.id, finalUser, commentText);
    }
    setCommentText('');
  };

  const handleShare = async () => {
    const shareUrl = window.location.origin + `/?remedyId=post:${post.id}`;
    const shareData = {
      title: isHindi ? 'घरेलू उपाय केयर पोस्ट' : 'Gharelu Upay Care Post',
      text: post.text,
      url: shareUrl
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        await incrementShareCount(db, post.id);
      } else {
        throw new Error('Share not supported');
      }
    } catch (e) {
      // Safe fallback for clipboard
      try {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareUrl);
          toast({ title: isHindi ? "लिंक कॉपी हो गया" : "Link Copied" });
          await incrementShareCount(db, post.id);
        }
      } catch (clipErr) {
        console.error("Clipboard failure", clipErr);
      }
    }
  };

  const handleDeletePost = async () => {
    if (!db) {
      toast({ variant: "destructive", title: "System Error", description: "Database connection not ready." });
      return;
    }

    try {
      await deletePost(db, post.id);
      toast({ title: isHindi ? "पोस्ट डिलीट कर दी गई" : "Post Deleted" });
    } catch (e: any) {
      console.error("Post delete error:", e);
      toast({ 
        variant: "destructive", 
        title: isHindi ? "डिलीट करने में विफल" : "Delete Failed",
        description: e.message || "Permission denied or network issue."
      });
    }
  };

  const handleReportPost = async () => {
    if (!db || !post.id) return;
    try {
      await updateDoc(doc(db, 'posts', post.id), { status: 'flagged' });
      toast({ 
        title: isHindi ? "पोस्ट रिपोर्ट कर दी गई" : "Post Reported", 
        description: isHindi ? "हम इसकी समीक्षा करेंगे।" : "We will review it shortly."
      });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleUpdatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    try {
      await updatePost(db, post.id, editingPost.text, editingPost.photos);
      setEditingPost(null);
      toast({ title: isHindi ? "पोस्ट अपडेट हो गई" : "Post Updated" });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Update Failed", description: e.message });
    }
  };

  useEffect(() => {
    if (showComments && db) {
      const q = query(collection(db, 'comments'), where('postId', '==', post.id));
      const unsub = onSnapshot(q, (snap) => {
        const fetchedComments = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Comment))
          .sort((a, b) => (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0));
        setComments(fetchedComments);
      });
      return unsub;
    }
  }, [showComments, post.id, db]);

  return (
    <Card className={cn(
      "rounded-[2.5rem] border-2 overflow-hidden transition-all",
      isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/5 shadow-sm"
    )}>
      <div className="p-6 space-y-4">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">{authorName[0]}</div>
            <div>
              <h4 className="font-bold text-[15px] leading-tight">{authorName}</h4>
              <p className="text-[10px] opacity-40 uppercase font-black tracking-widest">
                {formattedDate} {post.edited && <span className="text-accent ml-1">• Edited</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {post.status === 'pending' && (
              <span className="px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 text-[10px] font-black uppercase tracking-widest border border-orange-500/20">
                {isHindi ? 'पेंडिंग' : 'Pending'}
              </span>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="opacity-40 hover:opacity-100 p-1 h-8 w-8 rounded-full focus-visible:ring-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreVertical className="w-5 h-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className={cn("rounded-xl border-2 z-[150]", isNight ? "bg-zinc-900 border-white/10 text-white" : "bg-white border-primary/5 shadow-xl")}>
                {isAuthor ? (
                  <>
                    <DropdownMenuItem 
                      onSelect={(e) => {
                        e.preventDefault();
                        setEditingPost({ text: post.text, photos: post.photos });
                      }} 
                      className="gap-2 font-bold cursor-pointer h-10"
                    >
                      <Pencil className="w-4 h-4" /> {isHindi ? 'एडिट करें' : 'Edit'}
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onSelect={(e) => {
                        e.preventDefault();
                        handleDeletePost();
                      }} 
                      className="gap-2 font-bold text-destructive cursor-pointer h-10"
                    >
                      <Trash2 className="w-4 h-4" /> {isHindi ? 'डिलीट करें' : 'Delete'}
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem 
                    onSelect={(e) => {
                      e.preventDefault();
                      handleReportPost();
                    }}
                    className="gap-2 font-bold text-orange-500 cursor-pointer h-10"
                  >
                    <AlertTriangle className="w-4 h-4" /> {isHindi ? 'रिपोर्ट करें' : 'Report'}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <p className="text-[16px] leading-relaxed whitespace-pre-wrap">{post.text}</p>

        {post.photos && post.photos.length > 0 && (
          <div className={cn("grid gap-2 overflow-hidden rounded-2xl", post.photos.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
            {post.photos.map((url: string, i: number) => (
              <div key={i} className="relative group cursor-pointer overflow-hidden" onClick={() => onPhotoClick(url)}>
                <img src={url} className="w-full aspect-square object-cover transition-transform group-hover:scale-105" alt="Post" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 text-white"><Maximize2 className="w-6 h-6" /></div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-white/5">
          <div className="flex items-center gap-6">
            <button onClick={handleLike} className={cn("flex items-center gap-1.5 transition-all active:scale-125", isLiked ? "text-primary" : "opacity-40")}>
              <ThumbsUp className={cn("w-6 h-6", isLiked && "fill-current")} />
              {post.counts.likes > 0 && <span className="text-xs font-black">{toEnglishDigits(post.counts.likes)}</span>}
            </button>
            <button onClick={() => setShowComments(!showComments)} className={cn("flex items-center gap-1.5 transition-all", showComments ? "text-accent" : "opacity-40")}>
              <MessageCircle className="w-6 h-6" />
              {post.counts.comments > 0 && <span className="text-xs font-black">{toEnglishDigits(post.counts.comments)}</span>}
            </button>
            <button onClick={handleShare} className="opacity-40 hover:text-blue-500 transition-colors flex items-center gap-1.5">
              <Share2 className="w-6 h-6" />
              {post.counts.shares > 0 && <span className="text-xs font-black">{toEnglishDigits(post.counts.shares)}</span>}
            </button>
          </div>
          <button onClick={() => onToggleFavorite(`post:${post.id}`)} className={cn("transition-all active:scale-125", isFavorite ? "text-accent" : "opacity-40")}>
            <Heart className={cn("w-6 h-6", isFavorite && "fill-current")} />
          </button>
        </div>

        {showComments && (
          <div className="space-y-4 pt-4 mt-4 border-t border-white/5 animate-in slide-in-from-top-2 duration-300">
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {comments.map(c => (
                <div key={c.id} className={cn("p-3 rounded-2xl group/comment", c.isVaidyaJi ? "bg-accent/10 border border-accent/20" : "bg-primary/5")}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      {c.isVaidyaJi && <div className="bg-accent p-0.5 rounded-full"><Sparkles className="w-2.5 h-2.5 text-white" /></div>}
                      <span className={cn("text-[11px] font-black uppercase tracking-widest", c.isVaidyaJi ? "text-accent" : "opacity-40")}>{c.authorName}</span>
                      {c.edited && <span className="text-[9px] opacity-30 italic">Edited</span>}
                    </div>
                    {c.authorId === currentUserId && (
                      <div className="flex gap-2 opacity-0 group-hover/comment:opacity-100 transition-opacity">
                        <button onClick={() => { setEditingComment(c); setCommentText(c.text); }} className="text-accent p-1"><Pencil className="w-3 h-3" /></button>
                        <button onClick={() => deleteComment(db, post.id, c.id)} className="text-destructive p-1"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    )}
                  </div>
                  {editingComment?.id === c.id ? (
                    <div className="flex gap-2">
                      <Input value={commentText} onChange={e => setCommentText(e.target.value)} className="h-8 text-sm" />
                      <Button size="sm" onClick={handleAddComment} className="h-8 bg-accent text-white"><Send className="w-3 h-3" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingComment(null)} className="h-8"><X className="w-3 h-3" /></Button>
                    </div>
                  ) : (
                    <p className="text-sm font-medium">{c.text}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <Input 
                placeholder={isHindi ? "कमेंट लिखें..." : "Add a comment..."} 
                className="h-10 rounded-xl bg-white/5 border-white/10" 
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
              />
              <Button onClick={handleAddComment} className="bg-accent h-10 w-10 p-0 rounded-xl shrink-0"><Send className="w-4 h-4" /></Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={!!editingPost} onOpenChange={() => setEditingPost(null)}>
        <DialogContent className={cn("max-w-md rounded-3xl", isNight ? "bg-zinc-900 text-white" : "bg-white")}>
          <DialogHeader><DialogTitle>{isHindi ? 'पोस्ट एडिट करें' : 'Edit Post'}</DialogTitle></DialogHeader>
          <DialogDescription className="sr-only">Edit your post text and photos.</DialogDescription>
          <form onSubmit={handleUpdatePost} className="space-y-4">
            <Textarea value={editingPost?.text} onChange={e => setEditingPost({...editingPost, text: e.target.value})} className="min-h-[120px]" />
            <Button type="submit" className="w-full bg-accent text-white">{isHindi ? 'बदलाव सेव करें' : 'Save Changes'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
};