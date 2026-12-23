// ============================================================
//  firebaseConfig — วางค่าจาก Firebase Console ที่นี่
//  Project settings → Your apps → Web app → SDK setup and configuration
// ============================================================
import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

export const firebaseConfig = {
  apiKey: 'AIzaSyA806e9Vh_s0JRjJGUIpKUEfD4FqsAoZFs',
  authDomain: 'client-gallery-7b2e0.firebaseapp.com',
  projectId: 'client-gallery-7b2e0',
  storageBucket: 'client-gallery-7b2e0.firebasestorage.app',
  messagingSenderId: '683003099232',
  appId: '1:683003099232:web:daebb27582a0054427eb05',
}

const app = initializeApp(firebaseConfig)
export const db = getFirestore(app)
export const auth = getAuth(app)
