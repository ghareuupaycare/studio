'use client';

import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

export interface AnnouncementSettings {
  text: string;
  isActive: boolean;
  colorPreset: string;
  lastUpdated?: any;
}

export const COLOR_PRESETS: Record<string, { label: string; description: string; twClass: string; hex: string }> = {
  red: {
    label: 'सावधानी / अलर्ट',
    description: 'Warning / Alert',
    twClass: 'text-red-600',
    hex: '#ef4444'
  },
  green: {
    label: 'सामान्य संदेश',
    description: 'Normal Message',
    twClass: 'text-emerald-600',
    hex: '#10b981'
  },
  neem: {
    label: 'ब्रांडिंग थीम',
    description: 'Neem Theme',
    twClass: 'text-[#14532D]',
    hex: '#14532D'
  },
  gold: {
    label: 'विशेष घोषणा',
    description: 'Special Announcement',
    twClass: 'text-amber-500',
    hex: '#f59e0b'
  },
  blue: {
    label: 'नई जानकारी',
    description: 'New Information',
    twClass: 'text-blue-600',
    hex: '#2563eb'
  }
};

export const ANNOUNCEMENT_DOC_PATH = 'settings/announcement';

export function listenToAnnouncement(db: any, callback: (data: AnnouncementSettings | null) => void) {
  if (!db) return () => {};
  return onSnapshot(doc(db, ANNOUNCEMENT_DOC_PATH), (snap) => {
    if (snap.exists()) {
      callback(snap.data() as AnnouncementSettings);
    } else {
      callback({
        text: '',
        isActive: false,
        colorPreset: 'neem'
      });
    }
  });
}

export async function saveAnnouncement(db: any, settings: AnnouncementSettings) {
  if (!db) return;
  return setDoc(doc(db, ANNOUNCEMENT_DOC_PATH), {
    ...settings,
    lastUpdated: serverTimestamp()
  }, { merge: true });
}
