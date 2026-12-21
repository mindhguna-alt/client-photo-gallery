import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

export const firebaseConfig = {
  apiKey: "AIzaSyA806e9Vh_s0JRjJGUIpKUEfD4FqsAoZFs",
  authDomain: "https://firebaseapp.com",
  projectId: "client-gallery-7b2e0",
  storageBucket: "client-gallery-7b2e0.firebasestorage.app",
  messagingSenderId: "683003099232",
  appId: "1:683003099232:web:daebb27582a0054427eb05",
  measurementId: "G-ZQZJC3CWR4"
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
