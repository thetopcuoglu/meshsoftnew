/**
 * Firebase initialization and configuration
 * Shared module for Firestore database access
 */

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore, enableIndexedDbPersistence } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAPRwiKRoCtLwV7amBWz-yHWVwZkh4Urlk",
  authDomain: "meshsoftcut.firebaseapp.com",
  projectId: "meshsoftcut",
  storageBucket: "meshsoftcut.firebasestorage.app",
  messagingSenderId: "1049498154031",
  appId: "1:1049498154031:web:64a521b4bba4a0ee5dc2da"
};

let app: FirebaseApp;
let db: Firestore;

/**
 * Initialize Firebase app and Firestore
 * Safe to call multiple times - will only initialize once
 */
export function initializeFirebase(): { app: FirebaseApp; db: Firestore } {
  // Only initialize if not already initialized
  if (!getApps().length) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApps()[0];
  }

  // Get Firestore instance
  if (!db) {
    db = getFirestore(app);

    // Enable offline persistence (only on client-side)
    if (typeof window !== 'undefined') {
      enableIndexedDbPersistence(db).catch((err) => {
        if (err.code === 'failed-precondition') {
          // Multiple tabs open, persistence can only be enabled in one tab at a time
          console.warn('Firestore persistence failed: Multiple tabs open');
        } else if (err.code === 'unimplemented') {
          // Browser doesn't support persistence
          console.warn('Firestore persistence not supported by browser');
        }
      });
    }
  }

  return { app, db };
}

/**
 * Get Firestore database instance
 * Initializes Firebase if needed
 */
export function getDb(): Firestore {
  if (!db) {
    const initialized = initializeFirebase();
    return initialized.db;
  }
  return db;
}
