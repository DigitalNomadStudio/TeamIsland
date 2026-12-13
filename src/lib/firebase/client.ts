/**
 * Firebase client, lazily initialised.
 *
 * The app has to run before a Firebase project exists, so nothing here throws on
 * import. Call `firebaseConfigured()` before reaching for a service: when it is
 * false the setup screen still works, it just keeps the season in memory.
 */
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/**
 * Talk to the local emulators instead of the real project. Only for trying a
 * flow end to end on one machine; set with NEXT_PUBLIC_FIREBASE_EMULATORS=1.
 */
const useEmulators = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "1";

export function firebaseConfigured(): boolean {
  return Boolean(config.apiKey && config.projectId && config.appId);
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!firebaseConfigured()) return null;
  return getApps().length ? getApp() : initializeApp(config as Required<typeof config>);
}

let firestore: Firestore | null = null;

/**
 * Firestore, set up to drop undefined fields rather than throw on them.
 *
 * Half the types here have optional fields that are only filled in sometimes:
 * the custom season settings, a player's tribe, the period they went out. In
 * TypeScript that is undefined, and Firestore refuses to write undefined, so
 * without this every write needs hand-stripping and one day somebody forgets.
 */
export function getDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!firestore) {
    try {
      firestore = initializeFirestore(app, { ignoreUndefinedProperties: true });
      if (useEmulators) connectFirestoreEmulator(firestore, "127.0.0.1", 8080);
    } catch {
      // Already initialised somewhere else this session.
      firestore = getFirestore(app);
    }
  }
  return firestore;
}

let auth: Auth | null = null;

export function getAuthClient(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!auth) {
    auth = getAuth(app);
    if (useEmulators) connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return auth;
}

export function getStorageClient(): FirebaseStorage | null {
  const app = getFirebaseApp();
  return app ? getStorage(app) : null;
}
