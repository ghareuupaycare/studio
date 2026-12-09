'use client';

import { doc, getDoc, setDoc, query, collection, where, getDocs, serverTimestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  uniqueId: string;
  displayName: string;
  password?: string;
  avatar?: string;
  createdAt?: any;
}

const USERS_COLLECTION = 'users';
const LOCAL_STORAGE_KEY = 'gharelu_user_profile';

/**
 * Gets the current logged-in user from local storage
 */
export function getStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch (e) {
    return null;
  }
}

/**
 * Checks if a Unique ID is already taken
 */
export async function checkIdAvailability(db: any, uniqueId: string): Promise<boolean> {
  if (!db || !uniqueId) return false;
  const q = query(collection(db, USERS_COLLECTION), where('uniqueId', '==', uniqueId.toLowerCase()));
  const snap = await getDocs(q);
  return snap.empty;
}

/**
 * Registers or updates a user profile
 */
export async function saveUserProfile(db: any, profile: UserProfile) {
  if (!db || !profile.uniqueId) return;
  
  const userRef = doc(db, USERS_COLLECTION, profile.uniqueId.toLowerCase());
  const data = {
    ...profile,
    uniqueId: profile.uniqueId.toLowerCase(),
    updatedAt: serverTimestamp()
  };
  
  if (!profile.createdAt) {
    data.createdAt = serverTimestamp();
  }

  await setDoc(userRef, data, { merge: true });
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  return data;
}

/**
 * Log in a user by Unique ID and Password
 */
export async function loginUser(db: any, uniqueId: string, password: string): Promise<UserProfile | null> {
  if (!db || !uniqueId || !password) return null;
  
  const userRef = doc(db, USERS_COLLECTION, uniqueId.toLowerCase());
  const snap = await getDoc(userRef);
  
  if (snap.exists()) {
    const data = snap.data() as UserProfile;
    if (data.password === password) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
      return data;
    }
  }
  return null;
}

export function logoutUser() {
  localStorage.removeItem(LOCAL_STORAGE_KEY);
}
