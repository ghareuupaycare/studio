'use client';

import React, { createContext, useContext } from 'react';
import { FirebaseApp } from 'firebase/app';
import { Firestore } from 'firebase/firestore';
import { Auth } from 'firebase/auth';
import { FirebaseStorage } from 'firebase/storage';

interface FirebaseContextType {
  app: FirebaseApp | null;
  firestore: Firestore | null;
  auth: Auth | null;
  storage: FirebaseStorage | null;
}

const FirebaseContext = createContext<FirebaseContextType | null>(null);

export function FirebaseProvider({
  children,
  app,
  firestore,
  auth,
  storage,
}: {
  children: React.ReactNode;
  app: FirebaseApp | null;
  firestore: Firestore | null;
  auth: Auth | null;
  storage: FirebaseStorage | null;
}) {
  return (
    <FirebaseContext.Provider value={{ app, firestore, auth, storage }}>
      {children}
    </FirebaseContext.Provider>
  );
}

export const useFirebase = () => {
  const context = useContext(FirebaseContext);
  if (!context) throw new Error('useFirebase must be used within a FirebaseProvider');
  return context;
};

export const useFirebaseApp = () => {
  const app = useFirebase().app;
  if (!app) throw new Error('Firebase App not initialized');
  return app;
};

export const useFirestore = () => {
  const firestore = useFirebase().firestore;
  if (!firestore) throw new Error('Firestore not initialized');
  return firestore;
};

export const useAuth = () => {
  const auth = useFirebase().auth;
  if (!auth) throw new Error('Auth not initialized');
  return auth;
};

export const useStorage = () => {
  const storage = useFirebase().storage;
  if (!storage) throw new Error('Storage not initialized');
  return storage;
};
