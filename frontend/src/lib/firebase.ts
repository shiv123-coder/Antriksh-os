import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCe384ZsfhlpP-EkdY6jLpJzclwXbsVInw",
  authDomain: "antariksh-os.firebaseapp.com",
  projectId: "antariksh-os",
  storageBucket: "antariksh-os.firebasestorage.app",
  messagingSenderId: "1064216434484",
  appId: "1:1064216434484:web:07630d9f7339698402b761",
  measurementId: "G-3JVV277FEC"
};

// Initialize Firebase (prevent re-initialization during HMR)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
