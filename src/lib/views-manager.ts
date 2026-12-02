/**
 * @fileOverview Business logic for session-based view counting and statistics.
 * Uses sessionStorage to prevent duplicate counts in a single visit.
 */

import { 
  doc, 
  setDoc, 
  increment, 
  serverTimestamp, 
  onSnapshot, 
  collection,
  query,
  Firestore
} from 'firebase/firestore';

const SESSION_VIEWS_KEY = 'gharelu_session_views';

/**
 * Checks if a remedy should be incremented in the current session.
 */
export function shouldIncrementView(remedyId: string): boolean {
  if (typeof window === 'undefined') return false;
  
  try {
    const sessionData = sessionStorage.getItem(SESSION_VIEWS_KEY);
    const viewedIds: string[] = sessionData ? JSON.parse(sessionData) : [];
    
    if (viewedIds.includes(remedyId)) {
      return false;
    }
    
    // Add to session storage and allow increment
    viewedIds.push(remedyId);
    sessionStorage.setItem(SESSION_VIEWS_KEY, JSON.stringify(viewedIds));
    return true;
  } catch (e) {
    console.error("Session storage error:", e);
    return false;
  }
}

/**
 * Increments the view count for a specific remedy in Firestore.
 */
export async function incrementRemedyView(db: any, remedyId: string) {
  if (!db || !remedyId) return;
  
  try {
    const statsRef = doc(db, 'remedy_stats', remedyId);
    await setDoc(statsRef, {
      viewCount: increment(1),
      lastUpdated: serverTimestamp()
    }, { merge: true });
  } catch (e) {
    console.error("Failed to increment view:", e);
  }
}

/**
 * Manually sets or resets the view count (Admin only).
 */
export async function setManualViewCount(db: any, remedyId: string, count: number) {
  if (!db || !remedyId) return;
  
  try {
    const statsRef = doc(db, 'remedy_stats', remedyId);
    await setDoc(statsRef, {
      viewCount: count,
      lastUpdated: serverTimestamp()
    }, { merge: true });
  } catch (e) {
    console.error("Failed to set manual view count:", e);
    throw e;
  }
}

/**
 * Listens to a single remedy's stats in real-time.
 */
export function listenToRemedyStats(db: any, remedyId: string, callback: (data: any) => void) {
  if (!db || !remedyId) return () => {};
  
  return onSnapshot(doc(db, 'remedy_stats', remedyId), (docSnap) => {
    if (docSnap.exists()) {
      callback(docSnap.data());
    } else {
      callback({ viewCount: 0 });
    }
  });
}

/**
 * Listens to all remedy stats for the Admin dashboard.
 */
export function listenToAllStats(db: any, callback: (stats: Record<string, any>) => void) {
  if (!db) return () => {};
  
  return onSnapshot(collection(db, 'remedy_stats'), (snapshot) => {
    const allStats: Record<string, any> = {};
    snapshot.docs.forEach(doc => {
      allStats[doc.id] = doc.data();
    });
    callback(allStats);
  });
}
