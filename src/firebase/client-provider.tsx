'use client';

import React, { useEffect, useState } from 'react';
import { initializeFirebase } from './index';
import { FirebaseProvider } from './provider';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

export function FirebaseClientProvider({ children }: { children: React.ReactNode }) {
  const [services, setServices] = useState<ReturnType<typeof initializeFirebase> | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Initializing Firebase on the client side
    try {
      setServices(initializeFirebase());
    } catch (err) {
      console.error("Firebase Initialization Failure:", err);
    }
  }, []);

  // To fix hydration error, we ensure the initial render on both server and client
  // produces the same tree. On the server and during the first client pass,
  // 'mounted' is false, so it renders only the container div.
  return (
    <FirebaseProvider
      app={services?.app ?? null}
      firestore={services?.firestore ?? null}
      auth={services?.auth ?? null}
      storage={services?.storage ?? null}
    >
      <div className="min-h-screen bg-[#FDFBF7]">
        {mounted && services ? (
          <>
            <FirebaseErrorListener />
            {children}
          </>
        ) : null}
      </div>
    </FirebaseProvider>
  );
}
