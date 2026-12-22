import { HandRecord, Session, PlayerProfile, StreetRangeSelection } from '../types/poker';
import { SAMPLE_HANDS, SAMPLE_SESSIONS, SAMPLE_PROFILES } from '../data/sampleHands';
import { RangePreset, PRESET_LIBRARY } from './rangeMatrixUtils';

const DB_NAME = 'poker_study_db';
const DB_VERSION = 1;

export interface AppSettings {
  fourColorDeck: boolean;
  currencyDisplay: 'BB' | '$';
  playbackSpeed: number;
  autoAdvanceStreet: boolean;
  aiVoiceModeEnabled: boolean;
  geminiApiKey: string;
  geminiModel: string;
  geminiCustomPrompt: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  fourColorDeck: true,
  currencyDisplay: 'BB',
  playbackSpeed: 1,
  autoAdvanceStreet: true,
  aiVoiceModeEnabled: false,
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  geminiCustomPrompt: ''
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains('hands')) {
        const handStore = db.createObjectStore('hands', { keyPath: 'id' });
        handStore.createIndex('sessionId', 'sessionId', { unique: false });
        handStore.createIndex('date', 'date', { unique: false });
      }

      if (!db.objectStoreNames.contains('sessions')) {
        db.createObjectStore('sessions', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('profiles')) {
        db.createObjectStore('profiles', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('customPresets')) {
        db.createObjectStore('customPresets', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Initialize storage with sample data if first time
 */
export async function initializeStorage(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(['hands', 'sessions', 'profiles'], 'readonly');
  const handsCount = await new Promise<number>((res) => {
    const countReq = tx.objectStore('hands').count();
    countReq.onsuccess = () => res(countReq.result);
    countReq.onerror = () => res(0);
  });

  if (handsCount === 0) {
    // Populate sample data
    const writeTx = db.transaction(['hands', 'sessions', 'profiles'], 'readwrite');
    const handStore = writeTx.objectStore('hands');
    const sessionStore = writeTx.objectStore('sessions');
    const profileStore = writeTx.objectStore('profiles');

    for (const h of SAMPLE_HANDS) {
      handStore.put(h);
    }
    for (const s of SAMPLE_SESSIONS) {
      sessionStore.put(s);
    }
    for (const p of SAMPLE_PROFILES) {
      profileStore.put(p);
    }
  }
}

export async function getAllHands(): Promise<HandRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('hands', 'readonly');
    const store = tx.objectStore('hands');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function saveHand(hand: HandRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('hands', 'readwrite');
    const store = tx.objectStore('hands');
    const request = store.put(hand);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function saveMultipleHands(hands: HandRecord[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('hands', 'readwrite');
    const store = tx.objectStore('hands');
    for (const h of hands) {
      store.put(h);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteHand(handId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('hands', 'readwrite');
    const store = tx.objectStore('hands');
    const request = store.delete(handId);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function deleteHands(handIds: string[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('hands', 'readwrite');
    const store = tx.objectStore('hands');
    for (const id of handIds) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllSessions(): Promise<Session[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readonly');
    const store = tx.objectStore('sessions');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function saveSession(session: Session): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    const store = tx.objectStore('sessions');
    const request = store.put(session);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getAllProfiles(): Promise<PlayerProfile[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('profiles', 'readonly');
    const store = tx.objectStore('profiles');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function saveProfile(profile: PlayerProfile): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('profiles', 'readwrite');
    const store = tx.objectStore('profiles');
    const request = store.put(profile);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getCustomPresets(): Promise<RangePreset[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('customPresets', 'readonly');
    const store = tx.objectStore('customPresets');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCustomPreset(preset: RangePreset): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('customPresets', 'readwrite');
    const store = tx.objectStore('customPresets');
    const request = store.put(preset);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getSettings(): Promise<AppSettings> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction('settings', 'readonly');
    const store = tx.objectStore('settings');
    const request = store.get('app_settings');
    request.onsuccess = () => {
      const merged: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...(request.result?.value || {})
      };
      // Check localStorage fallback for API key/model if not yet in IDB
      try {
        if (!merged.geminiApiKey) {
          const lsKey = localStorage.getItem('pk_replayer_gemini_key');
          if (lsKey) merged.geminiApiKey = lsKey;
        }
      } catch {}
      resolve(merged);
    };
    request.onerror = () => resolve(DEFAULT_SETTINGS);
  });
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    if (settings.geminiApiKey) {
      localStorage.setItem('pk_replayer_gemini_key', settings.geminiApiKey.trim());
    } else {
      localStorage.removeItem('pk_replayer_gemini_key');
    }
  } catch {}
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readwrite');
    const store = tx.objectStore('settings');
    const request = store.put({ key: 'app_settings', value: settings });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Export entire database as JSON backup (redacts private API key)
 */
export async function exportDatabaseBackup(): Promise<string> {
  const hands = await getAllHands();
  const sessions = await getAllSessions();
  const profiles = await getAllProfiles();
  const customPresets = await getCustomPresets();
  const settings = await getSettings();
  const safeSettings = { ...settings, geminiApiKey: '' };

  const backupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    hands,
    sessions,
    profiles,
    customPresets,
    settings: safeSettings
  };

  return JSON.stringify(backupData, null, 2);
}

/**
 * Import database from JSON backup string
 */
export async function importDatabaseBackup(jsonString: string): Promise<boolean> {
  try {
    const data = JSON.parse(jsonString);
    if (!data.hands || !Array.isArray(data.hands)) {
      throw new Error('Invalid backup file format');
    }

    const db = await openDB();
    const tx = db.transaction(['hands', 'sessions', 'profiles', 'customPresets', 'settings'], 'readwrite');

    if (data.hands) {
      const store = tx.objectStore('hands');
      for (const h of data.hands) store.put(h);
    }
    if (data.sessions) {
      const store = tx.objectStore('sessions');
      for (const s of data.sessions) store.put(s);
    }
    if (data.profiles) {
      const store = tx.objectStore('profiles');
      for (const p of data.profiles) store.put(p);
    }
    if (data.customPresets) {
      const store = tx.objectStore('customPresets');
      for (const cp of data.customPresets) store.put(cp);
    }
    if (data.settings) {
      const store = tx.objectStore('settings');
      store.put({ key: 'app_settings', value: data.settings });
    }

    return true;
  } catch (err) {
    console.error('Failed to import backup:', err);
    return false;
  }
}
