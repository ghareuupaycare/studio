'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Image as ImageIcon, 
  Send, 
  Heart, 
  MessageCircle, 
  Share2, 
  X, 
  Paperclip, 
  MoreVertical, 
  Sparkles, 
  Loader2, 
  Info, 
  ThumbsUp, 
  Pencil,
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  AlertTriangle, 
  EyeOff 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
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
} from "@/components/ui/dialog";
import { useFirestore } from '@/firebase';
import { collection, query, where, onSnapshot, limit, doc, getDoc } from 'firebase/firestore';
import { 
  Post, 
  Comment, 
  createPost, 
  compressImage, 
  toggleLike, 
  addComment, 
  deletePost, 
  setPostStatus,
  deleteComment, 
  togglePinComment, 
  incrementShareCount,
  updatePost,
  updateComment
} from '@/lib/post-manager';
import { getStoredUser } from '@/lib/user-auth';
import { Language, Theme } from '@/app/page';
import { cn, toEnglishDigits } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { getChatUserId } from '@/lib/chat-sync';
import { UserProfileOverlay } from './user-profile-overlay';
import { useSearchParams } from 'next/navigation';

// Local SVG components for stability
const PinIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <line x1="12" y1="17" x2="12" y2="22" />
    <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.79-.9A.5.5 0 0 1 16 12.1V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v7.1a.5.5 0 0 1-.1.41l-1.79.9A2 2 0 0 0 5 15.24V17z" />
  </svg>
);

const EditIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
  </svg>
);

const TrashIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" x2="14" y1="11" x2="14" y2="17"/>
  </svg>
);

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
  const shouldOpenComments = searchParams.get('openComments') === 'true';
  
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);

  const postRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const currentUser = getStoredUser();
    setUser(currentUser);
    if (!db) return;

    const myId = currentUser?.uniqueId || getChatUserId();

    const q = query(
      collection(db, 'posts'),
      where('status', 'in', ['approved', 'pending', 'flagged']),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const fetchedPosts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post))
        .filter(post => post.status === 'approved' || post.status === 'flagged' || post.authorId === myId)
        .sort((a, b) => {
          const timeA = a.timestamp?.toMillis() || 0;
          const timeB = b.timestamp?.toMillis() || 0;
          return timeB - timeA;
        });
      setPosts(fetchedPosts);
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

  const handleEdit = (post: Post) => {
    setEditingPostId(post.id);
    setText(post.text);
    setPhotos(post.photos || []);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingPostId(null);
    setText('');
    setPhotos([]);
  };

  const handleSubmit = async () => {
    if (!text.trim() || !db) return;
    setIsSubmitting(true);
    const guestLabel = isHindi ? 'अतिथि' : 'Guest';
    const finalAuthor = user || { uniqueId: getChatUserId(), displayName: guestLabel };

    try {
      if (editingPostId) {
        await updatePost(db, editingPostId, text, photos);
        setEditingPostId(null);
        toast({ title: isHindi ? "पोस्ट अपडेट हो गई!" : "Post Updated!" });
      } else {
        await createPost(db, finalAuthor, text, photos);
        toast({ 
          title: isHindi ? "पोस्ट भेज दी गई!" : "Post Submitted!", 
          description: isHindi ? "अनुमोदन के बाद यह सार्वजनिक होगी।" : "It will be public after approval." 
        });

        const hasSeenPrompt = localStorage.getItem('gharelu_registration_prompt_shown');
        if (!user && !hasSeenPrompt) {
          setIsPromptOpen(true);
          localStorage.setItem('gharelu_registration_prompt_shown', 'true');
        }
      }
      setText('');
      setPhotos([]);
    } catch (e) {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardClass = cn(
    "rounded-[2.5rem] border-2 shadow-sm mb-4 transition-all",
    isNight ? "bg-zinc-950 border-white/5 text-white" : "bg-white border-primary/5"
  );

  return (
    <div className="space-y-6 max-w-xl mx-auto pb-20 animate-in fade-in duration-500">
      <Card className={cn(cardClass, "p-5 border-accent/20")}>
        {editingPostId && (
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-accent flex items-center gap-1.5">
              <Pencil className="w-3 h-3" /> {isHindi ? 'पोस्ट एडिट कर रहे हैं' : 'Editing Post'}
            </span>
            <Button variant="ghost" size="sm" onClick={cancelEdit} className="h-6 text-[10px] font-black uppercase text-red-500 hover:bg-red-50">{isHindi ? 'रद्द करें' : 'Cancel'}</Button>
          </div>
        )}
        <div className="flex gap-3 items-start">
          <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-white shrink-0 font-bold">
            {user?.displayName?.[0] || 'G'}
          </div>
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
                    <img src={p} className="object-cover w-full h-full" alt="Preview" />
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
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : (editingPostId ? (isHindi ? 'अपडेट करें' : 'Update') : (isHindi ? 'पोस्ट करें' : 'Post'))}
              </Button>
            </div>
          </div>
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
              onEdit={handleEdit}
              autoOpenComments={targetPostId === post.id && shouldOpenComments}
            />
          </div>
        ))}
      </div>

      <UserProfileOverlay isOpen={isPromptOpen} onClose={() => setIsPromptOpen(false)} lang={lang} theme={theme} initialMode="prompt" />

      <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
        <DialogContent className="max-w-none w-full h-full p-0 bg-black/95 border-none flex flex-col items-center justify-center z-[300] text-white">
          <div className="absolute top-4 right-4 flex gap-2 z-50">
            <Button variant="ghost" size="icon" onClick={() => setZoomScale(s => Math.min(s + 0.5, 3))} className="bg-white/10 rounded-full"><ZoomIn /></Button>
            <Button variant="ghost" size="icon" onClick={() => setZoomScale(s => Math.max(s - 0.5, 0.5))} className="bg-white/10 rounded-full"><ZoomOut /></Button>
            <Button variant="ghost" size="icon" onClick={() => setSelectedPhoto(null)} className="bg-white/10 rounded-full"><X /></Button>
          </div>
          <div className="w-full h-full flex items-center justify-center overflow-auto p-4">
            {selectedPhoto && <img src={selectedPhoto} className="max-w-full max-h-full transition-transform" style={{ transform: `scale(${zoomScale})` }} alt="Full view" />}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const PostCard = ({ post, user, lang, theme, db, favorites, onToggleFavorite, onPhotoClick, onEdit, autoOpenComments }: any) => {
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';
  const { toast } = useToast();
  const [isLiked, setIsLiked] = useState(false);
  const [showComments, setShowComments] = useState(autoOpenComments || false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [commentEditText, setCommentEditText] = useState('');

  const currentUserId = user?.uniqueId || getChatUserId();
  const isAuthor = post.authorId === currentUserId;
  const isFavorite = favorites.includes(`post:${post.id}`);
  const isVaidya = post.authorId === 'admin_vaidya' || post.authorName === 'वैद्य जी';

  useEffect(() => {
    if (autoOpenComments) {
      setShowComments(true);
      // Small timeout to ensure rendering
      setTimeout(() => {
        document.getElementById(`comments-${post.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 800);
    }
  }, [autoOpenComments, post.id]);

  useEffect(() => {
    if (db) {
      const unsub = onSnapshot(doc(db, 'post_interactions', `${currentUserId}_like_${post.id}`), (snap) => setIsLiked(snap.exists()));
      return unsub;
    }
  }, [db, post.id, currentUserId]);

  useEffect(() => {
    if (showComments && db) {
      const q = query(collection(db, 'comments'), where('postId', '==', post.id), where('status', '==', 'visible'));
      return onSnapshot(q, (snap) => {
        const all = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Comment))
          .sort((a, b) => {
            if (a.id === post.pinnedCommentId) return -1;
            if (b.id === post.pinnedCommentId) return 1;
            return (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0);
          });
        setComments(all);
      });
    }
  }, [showComments, post.id, db, post.pinnedCommentId]);

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    const finalUser = user || { uniqueId: getChatUserId(), displayName: isHindi ? 'अतिथि' : 'Guest' };
    
    // Determine who to notify:
    // 1. If replying to a comment, notify that comment author.
    // 2. If top-level comment, notify the post author.
    const targetUserId = replyTo ? replyTo.authorId : post.authorId;

    await addComment(db, post.id, finalUser, commentText, false, replyTo?.id || null, targetUserId);
    setCommentText('');
    setReplyTo(null);
    toast({ title: isHindi ? "कमेंट भेज दिया गया" : "Comment sent" });
  };

  const handleUpdateComment = async () => {
    if (!commentEditText.trim() || !editingCommentId) return;
    try {
      await updateComment(db, editingCommentId, commentEditText);
      setEditingCommentId(null);
      setCommentEditText('');
      toast({ title: isHindi ? "कमेंट अपडेट हो गया" : "Comment Updated" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error" });
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?remedyId=post:${post.id}`;
    if (navigator.share) {
      await navigator.share({ title: isHindi ? 'घरेलू उपाय' : 'Gharelu Upay', text: post.text, url: shareUrl });
      await incrementShareCount(db, post.id);
    } else {
      navigator.clipboard.writeText(shareUrl);
      toast({ title: isHindi ? "लिंक कॉपी हो गया" : "Link Copied" });
    }
  };

  const mainComments = comments.filter(c => !c.parentId);
  const getReplies = (parentId: string) => comments.filter(c => c.parentId === parentId);

  return (
    <Card className={cn("rounded-[2.5rem] border-2 transition-all", isNight ? "bg-zinc-950 border-white/10 text-white" : "bg-white border-primary/5 shadow-sm")}>
      <div className="p-6 space-y-4">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center text-white font-bold",
              isVaidya ? "bg-accent shadow-lg" : "bg-primary/10 text-primary"
            )}>
              {post.authorName ? post.authorName[0] : 'U'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className={cn("font-bold text-[15px]", isVaidya && "text-accent")}>
                  {post.authorName}
                </h4>
                {post.status === 'pending' && (
                  <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-600 text-[9px] font-black uppercase tracking-widest border border-orange-200">
                    {isHindi ? 'पेंडिंग' : 'Pending'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 opacity-40">
                <p className="text-[10px] uppercase font-black">{post.timestamp ? new Date(post.timestamp.toMillis()).toLocaleDateString() : ''}</p>
                {post.edited && <span className="text-[9px] font-bold">({isHindi ? 'संपादित' : 'Edited'})</span>}
              </div>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="opacity-40 hover:opacity-100 rounded-full"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn("rounded-xl z-[150]", isNight ? "bg-zinc-900 border-white/10 text-white" : "bg-white border-primary/5 shadow-xl")}>
              {isAuthor && (
                <>
                  <DropdownMenuItem onClick={() => onEdit(post)} className="font-bold">
                    <EditIcon className="w-4 h-4 mr-2" /> {isHindi ? 'एडिट' : 'Edit'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => deletePost(db, post.id)} className="text-red-500 font-bold">
                    <TrashIcon className="w-4 h-4 mr-2" /> {isHindi ? 'डिलीट' : 'Delete'}
                  </DropdownMenuItem>
                </>
              )}
              {!isAuthor && (
                <DropdownMenuItem onClick={() => setPostStatus(db, post.id, 'flagged')} className="text-orange-500 font-bold">
                  <AlertTriangle className="w-4 h-4 mr-2" /> {isHindi ? 'रिपोर्ट' : 'Report'}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <p className="text-[16px] leading-relaxed whitespace-pre-wrap">{post.text}</p>
        
        {post.photos?.length > 0 && (
          <div className={cn("grid gap-2 overflow-hidden rounded-2xl", post.photos.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
            {post.photos.map((url: string) => (
              <div key={url} className="relative group cursor-pointer" onClick={() => onPhotoClick(url)}>
                <img src={url} className="w-full aspect-square object-cover" alt="Post content" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 text-white"><Maximize2 /></div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-white/5">
          <div className="flex items-center gap-6">
            <button onClick={() => toggleLike(db, post.id, currentUserId)} className={cn("flex items-center gap-1.5 transition-all", isLiked ? "text-primary scale-110" : "opacity-40")}><ThumbsUp className={cn("w-6 h-6", isLiked && "fill-current")} /> {toEnglishDigits(post.counts.likes)}</button>
            <button onClick={() => setShowComments(!showComments)} className={cn("flex items-center gap-1.5 transition-all", showComments ? "text-accent" : "opacity-40")}><MessageCircle className="w-6 h-6" /> {toEnglishDigits(post.counts.comments)}</button>
            <button onClick={handleShare} className="opacity-40 hover:text-blue-500 flex items-center gap-1.5"><Share2 className="w-6 h-6" /> {toEnglishDigits(post.counts.shares)}</button>
          </div>
          <button onClick={() => onToggleFavorite(`post:${post.id}`)} className={cn("transition-all", isFavorite ? "text-accent" : "opacity-40")}>
            <Heart className={cn("w-6 h-6", isFavorite && "fill-current")} />
          </button>
        </div>

        {showComments && (
          <div id={`comments-${post.id}`} className="space-y-4 pt-4 border-t border-white/5 animate-in slide-in-from-top-2">
            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {mainComments.map(c => {
                const isCommentAuthor = c.authorId === currentUserId;
                const isPinned = c.id === post.pinnedCommentId;
                
                return (
                  <div key={c.id} className="space-y-2">
                    <div className={cn("p-3 rounded-2xl relative", isPinned ? "border-2 border-accent/30 bg-accent/5" : "bg-primary/5")}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          {isPinned && <PinIcon className="w-3 h-3 text-accent fill-current" />}
                          <span className={cn("text-[11px] font-black uppercase", c.isVaidyaJi ? "text-accent" : "opacity-40")}>{c.authorName}</span>
                          <span className="text-[9px] opacity-30 font-bold">{c.timestamp ? new Date(c.timestamp.toMillis()).toLocaleDateString() : ''}</span>
                          {c.edited && <span className="text-[8px] opacity-30 font-bold uppercase">({isHindi ? 'संपादित' : 'Edited'})</span>}
                        </div>
                        
                        {(isCommentAuthor) && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-6 w-6 rounded-full opacity-20"><MoreVertical className="w-3 h-3"/></Button></DropdownMenuTrigger>
                            <DropdownMenuContent className="rounded-xl font-bold">
                              <DropdownMenuItem onClick={() => { setEditingCommentId(c.id); setCommentEditText(c.text); }}>
                                <EditIcon className="w-3 h-3 mr-2" /> {isHindi ? 'एडिट' : 'Edit'}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => deleteComment(db, post.id, c.id)} className="text-red-500">
                                <TrashIcon className="w-3 h-3 mr-2" /> {isHindi ? 'डिलीट' : 'Delete'}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>

                      {editingCommentId === c.id ? (
                        <div className="space-y-2 py-1">
                          <Textarea 
                            className="min-h-[60px] text-sm rounded-xl" 
                            value={commentEditText} 
                            onChange={e => setCommentEditText(e.target.value)}
                            autoFocus
                          />
                          <div className="flex gap-2 justify-end">
                            <Button size="sm" variant="ghost" onClick={() => setEditingCommentId(null)} className="h-7 text-xs">{isHindi ? 'रद्द' : 'Cancel'}</Button>
                            <Button size="sm" onClick={handleUpdateComment} className="h-7 text-xs bg-accent text-white">{isHindi ? 'अपडेट' : 'Update'}</Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm font-medium">{c.text}</p>
                          <button onClick={() => setReplyTo(c)} className="text-[10px] font-black uppercase text-accent mt-2">{isHindi ? 'जवाब दें' : 'Reply'}</button>
                        </>
                      )}
                    </div>

                    <div className="ml-8 space-y-2">
                      {getReplies(c.id).map(r => (
                        <div key={r.id} className={cn("p-3 rounded-2xl border-l-2", r.isVaidyaJi ? "bg-accent/5 border-accent" : "bg-primary/5 border-primary/10")}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className={cn("text-[11px] font-black uppercase", r.isVaidyaJi ? "text-accent" : "opacity-40")}>{r.authorName}</span>
                            {r.edited && <span className="text-[8px] opacity-30 font-bold uppercase">({isHindi ? 'संपादित' : 'Edited'})</span>}
                          </div>
                          <p className="text-sm">{r.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              {replyTo && (
                <div className="flex items-center justify-between px-3 py-1 bg-accent/10 rounded-t-xl border-x border-t border-accent/20">
                  <span className="text-[10px] font-bold text-accent">Replying to {replyTo.authorName}</span>
                  <button onClick={() => setReplyTo(null)}><X className="w-3 h-3" /></button>
                </div>
              )}
              <div className="flex gap-2">
                <Input placeholder={isHindi ? "कमेंट लिखें..." : "Add a comment..."} className={cn("h-10 rounded-xl", replyTo && "rounded-t-none")} value={commentText} onChange={e => setCommentText(e.target.value)} />
                <Button onClick={handleAddComment} className="bg-accent h-10 w-10 p-0 rounded-xl"><Send className="w-4 h-4" /></Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};
