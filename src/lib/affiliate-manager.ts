'use client';
/**
 * @fileOverview Modular utility for managing Affiliate Ingredients Links.
 * Handles Firestore CRUD for affiliate_links/{remedyId}.
 */

import { doc, getDoc, setDoc, onSnapshot, collection, serverTimestamp } from 'firebase/firestore';

export interface AffiliateItem {
  nameHi: string;
  nameEn: string;
  url: string;
}

export interface AffiliateData {
  items: AffiliateItem[];
  lastUpdated?: any;
}

export const AFFILIATE_COLLECTION = 'affiliate_links';

/**
 * Fetches affiliate links for a specific remedy.
 */
export async function getAffiliateLinks(db: any, remedyId: string): Promise<AffiliateData | null> {
  if (!db || !remedyId) return null;
  try {
    const snap = await getDoc(doc(db, AFFILIATE_COLLECTION, remedyId));
    return snap.exists() ? snap.data() as AffiliateData : null;
  } catch (e) {
    console.error("Error fetching affiliate links", e);
    return null;
  }
}

/**
 * Saves or updates affiliate links for a remedy.
 */
export async function saveAffiliateLinks(db: any, remedyId: string, items: AffiliateItem[]) {
  if (!db || !remedyId) return;
  const docRef = doc(db, AFFILIATE_COLLECTION, remedyId);
  await setDoc(docRef, { 
    items, 
    lastUpdated: serverTimestamp() 
  });
}

/**
 * Listens to all affiliate links for Admin management.
 */
export function listenToAllAffiliateLinks(db: any, callback: (data: Record<string, AffiliateData>) => void) {
  if (!db) return () => {};
  return onSnapshot(collection(db, AFFILIATE_COLLECTION), (snapshot) => {
    const allData: Record<string, AffiliateData> = {};
    snapshot.docs.forEach(doc => {
      allData[doc.id] = doc.data() as AffiliateData;
    });
    callback(allData);
  });
}
