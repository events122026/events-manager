/**
 * Firebase Admin initialization.
 * Used for Firestore access from API routes / server code.
 *
 * In local development you can use the Firebase emulator or a service-account
 * key. In production (Firebase Functions / Cloud Run) the default credentials
 * are used automatically.
 */

import { initializeApp, getApps, cert, App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";

let app: App;
let db: Firestore;

export function getFirebaseApp(): App {
  if (!getApps().length) {
    // Prefer Application Default Credentials (works in Firebase / GCP).
    // For local dev, set GOOGLE_APPLICATION_CREDENTIALS or use emulator.
    app = initializeApp({
      // projectId can be set via FIREBASE_PROJECT_ID env if needed
      projectId: process.env.FIREBASE_PROJECT_ID,
    });
  } else {
    app = getApps()[0]!;
  }
  return app;
}

export function getDb(): Firestore {
  if (!db) {
    getFirebaseApp();
    db = getFirestore();
    // Defense in depth: ignore undefined properties so optional fields don't crash writes.
    db.settings({ ignoreUndefinedProperties: true });
  }
  return db;
}
