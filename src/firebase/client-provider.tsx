'use client';

import React, { useEffect, useState } from 'react';
import { initializeFirebase } from './index';
import { FirebaseProvider } from './provider';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

export function FirebaseClientProvider({ children }: { children: React.ReactNode }) {
  const [services, setServices] = useState<ReturnType<typeof initializeFirebase> | null>(null);

  useEffect(() => {
    // Initializing Firebase on the client side
    try {
      setServices(initializeFirebase());
    } catch (err) {
      console.error("Firebase Initialization Failure:", err);
    }
  }, []);

  // Prevent white screen during initialization by returning a themed placeholder
  if (!services) return <div className="min-h-screen bg-[#FDFBF7]" />;

  return (
    <FirebaseProvider
      app={services.app}
      firestore={services.firestore}
      auth={services.auth}
      storage={services.storage}
    >
      <FirebaseErrorListener />
      {children}
    </FirebaseProvider>
  );
}
