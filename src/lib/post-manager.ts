'use client';

import { 
  collection, addDoc, updateDoc, doc, deleteDoc, 
  query, where, orderBy, onSnapshot, serverTimestamp, 
  increment, getDoc, setDoc, writeBatch
} from 'firebase/firestore';

export interface Post {
  id: string;
  text: string;
  photos: string[];
  authorId: string;
  authorName: string;
  status: 'pending' | 'approved' | 'flagged' | 'hidden';
  counts: {
    likes: number;
    comments: number;
    shares: number;
  };
  pinnedCommentId?: string | null;
  timestamp: any;
  edited?: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  parentId?: string | null; // For nested replies
  authorId: string;
  authorName: string;
  text: string;
  isVaidyaJi: boolean;
  isPinned?: boolean;
  status: 'visible' | 'hidden';
  replyToUserId?: string; // For notifications
  timestamp: any;
  edited?: boolean;
}

/**
 * Client-side photo compression to ~150KB
 */
export async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1000;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH) {
          height *= MAX_WIDTH / width;
          width = MAX_WIDTH;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.6);
        resolve(compressedBase64);
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
}

/**
 * Create a new post
 */
export async function createPost(db: any, author: any, text: string, photos: string[], isAdmin: boolean = false) {
  if (!db || !author) return;
  return addDoc(collection(db, 'posts'), {
    text,
    photos,
    authorId: author.uniqueId,
    authorName: isAdmin ? "वैद्य जी" : author.displayName,
    status: isAdmin ? 'approved' : 'pending',
    counts: { likes: 0, comments: 0, shares: 0 },
    timestamp: serverTimestamp()
  });
}

/**
 * Update a post
 */
export async function updatePost(db: any, postId: string, text: string, photos: string[]) {
  if (!db) return;
  return updateDoc(doc(db, 'posts', postId), {
    text,
    photos,
    edited: true,
    lastUpdated: serverTimestamp()
  });
}

/**
 * Change post status (Hide/Approve/Flag)
 */
export async function setPostStatus(db: any, postId: string, status: 'approved' | 'flagged' | 'hidden') {
  if (!db) return;
  return updateDoc(doc(db, 'posts', postId), { status });
}

/**
 * Delete a post
 */
export async function deletePost(db: any, postId: string) {
  if (!db) return;
  return deleteDoc(doc(db, 'posts', postId));
}

/**
 * Add a comment or reply
 */
export async function addComment(
  db: any, 
  postId: string, 
  author: any, 
  text: string, 
  isVaidyaJi: boolean = false,
  parentId: string | null = null,
  replyToUserId?: string
) {
  if (!db || !author) return;
  
  const commentData: any = {
    postId,
    parentId,
    authorId: author.uniqueId,
    authorName: isVaidyaJi ? "वैद्य जी" : author.displayName,
    text,
    isVaidyaJi,
    status: 'visible',
    timestamp: serverTimestamp()
  };

  if (replyToUserId && replyToUserId !== author.uniqueId) {
    commentData.replyToUserId = replyToUserId;
    commentData.isRead = false;
  }
  
  await addDoc(collection(db, 'comments'), commentData);

  return updateDoc(doc(db, 'posts', postId), {
    'counts.comments': increment(1)
  });
}

/**
 * Update a comment
 */
export async function updateComment(db: any, commentId: string, text: string) {
  if (!db) return;
  return updateDoc(doc(db, 'comments', commentId), {
    text: text.trim(),
    edited: true,
    lastUpdated: serverTimestamp()
  });
}

/**
 * Toggle Pin for a comment. Only one can be pinned per post.
 */
export async function togglePinComment(db: any, postId: string, commentId: string, currentPinnedId?: string | null) {
  if (!db) return;
  const batch = writeBatch(db);

  // If unpinning
  if (currentPinnedId === commentId) {
    batch.update(doc(db, 'posts', postId), { pinnedCommentId: null });
    batch.update(doc(db, 'comments', commentId), { isPinned: false });
  } else {
    // If pinning new
    if (currentPinnedId) {
      // Find the old pinned comment and unpin it in DB
      // We don't have its Ref here directly, but we can update it if we know the ID
      batch.update(doc(db, 'comments', currentPinnedId), { isPinned: false });
    }
    batch.update(doc(db, 'posts', postId), { pinnedCommentId: commentId });
    batch.update(doc(db, 'comments', commentId), { isPinned: true });
  }

  return batch.commit();
}

/**
 * Hide a comment
 */
export async function setCommentStatus(db: any, commentId: string, status: 'visible' | 'hidden') {
  if (!db) return;
  return updateDoc(doc(db, 'comments', commentId), { status });
}

/**
 * Delete a comment
 */
export async function deleteComment(db: any, postId: string, commentId: string) {
  if (!db) return;
  await deleteDoc(doc(db, 'comments', commentId));
  return updateDoc(doc(db, 'posts', postId), {
    'counts.comments': increment(-1)
  });
}

/**
 * Toggle Like for a post
 */
export async function toggleLike(db: any, postId: string, userId: string) {
  if (!db || !userId) return;
  const likeRef = doc(db, 'post_interactions', `${userId}_like_${postId}`);
  const snap = await getDoc(likeRef);

  if (snap.exists()) {
    await deleteDoc(likeRef);
    await updateDoc(doc(db, 'posts', postId), { 'counts.likes': increment(-1) });
    return false;
  } else {
    await setDoc(likeRef, { type: 'like', userId, postId, timestamp: serverTimestamp() });
    await updateDoc(doc(db, 'posts', postId), { 'counts.likes': increment(1) });
    return true;
  }
}

/**
 * Increment Share Count
 */
export async function incrementShareCount(db: any, postId: string) {
  if (!db) return;
  return updateDoc(doc(db, 'posts', postId), {
    'counts.shares': increment(1)
  });
}
