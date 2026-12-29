import { initializeApp, getApps, getApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "antariksh-os.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "antariksh-os",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "antariksh-os.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "1064216434484",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:1064216434484:web:07630d9f7339698402b761",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-3JVV277FEC",
};

const app = getApps().length
  ? getApp()
  : firebaseConfig.apiKey
    ? initializeApp(firebaseConfig)
    : null;

// Prefer localStorage over IndexedDB so browsers with blocked/corrupted IDB stay signed in.
function initClientAuth(): Auth {
  if (!app) {
    return {} as Auth;
  }
  if (typeof window === "undefined") {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
    });
  } catch {
    return getAuth(app);
  }
}

const auth = initClientAuth();
const db = app ? getFirestore(app) : ({} as Firestore);

export { app, auth, db };
