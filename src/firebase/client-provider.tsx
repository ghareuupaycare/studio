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
    // Initializing Firebase on the client side only
    try {
      setServices(initializeFirebase());
    } catch (err) {
      console.error("Firebase Initialization Failure:", err);
    }
  }, []);

  // Hydration safety: Next.js requires the server-rendered HTML and the first client-rendered
  // HTML to be identical. We render the provider but defer its active state (and children)
  // until after the component has mounted on the client.
  return (
    <FirebaseProvider
      app={services?.app ?? null}
      firestore={services?.firestore ?? null}
      auth={services?.auth ?? null}
      storage={services?.storage ?? null}
    >
      {mounted && services ? (
        <>
          <FirebaseErrorListener />
          {children}
        </>
      ) : null}
    </FirebaseProvider>
  );
}
