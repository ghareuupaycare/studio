'use client';

import React, { useState } from 'react';
import { Comment, togglePinComment, setCommentStatus, deleteComment, addComment } from '@/lib/post-manager';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  MoreVertical, Send, X, CornerDownRight, Sparkles, Loader2, Eye, EyeOff 
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Local SVG components for stability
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

interface AdminCommentItemProps {
  comment: Comment;
  postId: string;
  pinnedId?: string | null;
  replies: Comment[];
  allComments: Comment[];
  db: any;
  isNight: boolean;
  level?: number;
}

export const AdminCommentItem = ({ 
  comment, postId, pinnedId, replies, allComments, db, isNight, level = 0 
}: AdminCommentItemProps) => {
  const [isReplying, setIsReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isPinned = pinnedId === comment.id;
  const isHidden = comment.status === 'hidden';

  const handleSendReply = async () => {
    if (!replyText.trim() || !db) return;
    setIsSubmitting(true);
    try {
      await addComment(
        db, 
        postId, 
        { uniqueId: 'admin_vaidya', displayName: 'वैद्य जी' }, 
        replyText, 
        true, 
        comment.id, 
        comment.authorId
      );
      setReplyText('');
      setIsReplying(false);
    } catch (e) {}
    finally { setIsSubmitting(false); }
  };

  return (
    <div className="space-y-3">
      <div className={cn(
        "p-4 rounded-2xl border-2 transition-all relative group",
        isPinned ? "border-accent/40 bg-accent/5" : (isHidden ? "opacity-50 grayscale border-dashed" : "border-primary/5 bg-white/5"),
        level > 0 && "ml-4 sm:ml-8 border-l-4"
      )}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {level > 0 && <CornerDownRight className="w-3 h-3 opacity-30" />}
            {isPinned && <PinIcon className="w-3 h-3 text-accent fill-current" />}
            <span className={cn("text-[11px] font-black uppercase", comment.isVaidyaJi ? "text-accent" : "opacity-50")}>
              {comment.authorName}
            </span>
            {isHidden && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-bold tracking-widest uppercase">HIDDEN</span>}
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl font-bold">
              <DropdownMenuItem onClick={() => togglePinComment(db, postId, comment.id, pinnedId)}>
                <PinIcon className="w-4 h-4 mr-2" /> {isPinned ? 'Unpin' : 'Pin to Top'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setCommentStatus(db, comment.id, isHidden ? 'visible' : 'hidden')}>
                {isHidden ? <><Eye className="w-4 h-4 mr-2" /> Unhide</> : <><EyeOff className="w-4 h-4 mr-2" /> Hide Publicly</>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => deleteComment(db, postId, comment.id)} className="text-red-500">
                <TrashIcon className="w-4 h-4 mr-2" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <p className="text-sm font-medium leading-relaxed">{comment.text}</p>
        
        <div className="flex items-center justify-between mt-3">
          <p className="text-[9px] opacity-30 font-bold uppercase">
            {comment.timestamp ? new Date(comment.timestamp.toMillis()).toLocaleString() : ''} {comment.edited && '(EDITED)'}
          </p>
          <button 
            onClick={() => setIsReplying(!isReplying)}
            className="text-[10px] font-black uppercase text-accent hover:underline flex items-center gap-1"
          >
            {isReplying ? <X className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
            {isReplying ? 'Cancel' : 'Reply as Vaidya Ji'}
          </button>
        </div>

        {isReplying && (
          <div className="mt-4 pt-4 border-t border-white/5 flex gap-2 animate-in slide-in-from-top-2">
            <Input 
              placeholder="जवाब लिखें..." 
              value={replyText} 
              onChange={e => setReplyText(e.target.value)}
              className="h-10 text-sm"
              autoFocus
              onKeyDown={e => e.key === 'Enter' && handleSendReply()}
            />
            <Button onClick={handleSendReply} disabled={isSubmitting || !replyText.trim()} className="bg-accent h-10 w-10 p-0">
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        )}
      </div>

      {/* Recursive Render for Replies */}
      {replies.length > 0 && (
        <div className="space-y-3">
          {replies.map(reply => (
            <AdminCommentItem 
              key={reply.id}
              comment={reply}
              postId={postId}
              pinnedId={pinnedId}
              replies={allComments.filter(c => c.parentId === reply.id)}
              allComments={allComments}
              db={db}
              isNight={isNight}
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};
