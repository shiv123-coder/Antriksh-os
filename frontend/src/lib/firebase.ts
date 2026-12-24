import { initializeApp, getApps, getApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCe384ZsfhlpP-EkdY6jLpJzclwXbsVInw",
  authDomain: "antariksh-os.firebaseapp.com",
  projectId: "antariksh-os",
  storageBucket: "antariksh-os.firebasestorage.app",
  messagingSenderId: "1064216434484",
  appId: "1:1064216434484:web:07630d9f7339698402b761",
  measurementId: "G-3JVV277FEC",
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Prefer localStorage over IndexedDB so browsers with blocked/corrupted IDB stay signed in.
function initClientAuth(): Auth {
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
const db = getFirestore(app);

export { app, auth, db };
