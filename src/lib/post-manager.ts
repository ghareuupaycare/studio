'use client';

import { 
  collection, addDoc, updateDoc, doc, deleteDoc, 
  query, where, orderBy, onSnapshot, serverTimestamp, 
  increment, getDoc, setDoc 
} from 'firebase/firestore';

export interface Post {
  id: string;
  text: string;
  photos: string[];
  authorId: string;
  authorName: string;
  status: 'pending' | 'approved' | 'flagged';
  counts: {
    likes: number;
    comments: number;
    shares: number;
  };
  timestamp: any;
  edited?: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  text: string;
  isVaidyaJi: boolean;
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

        // Quality 0.6 usually results in ~100-150KB for a standard photo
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
export async function createPost(db: any, author: any, text: string, photos: string[]) {
  if (!db || !author) return;
  return addDoc(collection(db, 'posts'), {
    text,
    photos,
    authorId: author.uniqueId,
    authorName: author.displayName,
    status: 'pending',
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
 * Delete a post
 */
export async function deletePost(db: any, postId: string) {
  if (!db) return;
  return deleteDoc(doc(db, 'posts', postId));
}

/**
 * Add a comment
 */
export async function addComment(db: any, postId: string, author: any, text: string, isVaidyaJi: boolean = false) {
  if (!db || !author) return;
  
  await addDoc(collection(db, 'comments'), {
    postId,
    authorId: author.uniqueId,
    authorName: isVaidyaJi ? "Vaidya Ji" : author.displayName,
    text,
    isVaidyaJi,
    timestamp: serverTimestamp()
  });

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
    text,
    edited: true,
    lastUpdated: serverTimestamp()
  });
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
 * Toggle Favorite for a post
 */
export async function toggleFavoritePost(db: any, postId: string, userId: string) {
  if (!db || !userId) return;
  const favRef = doc(db, 'post_interactions', `${userId}_fav_${postId}`);
  const snap = await getDoc(favRef);

  if (snap.exists()) {
    await deleteDoc(favRef);
    return false;
  } else {
    await setDoc(favRef, { type: 'favorite', userId, postId, timestamp: serverTimestamp() });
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
