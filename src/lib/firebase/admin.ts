/**
 * The server's own way into the database: reads and writes that no phone is
 * allowed to make, like the ballots.
 *
 * Server only. Never import this from a "use client" file.
 *
 * Optional, the same as the client: when there are no credentials it returns
 * null and the caller says so plainly. Credentials exist in three places:
 * on the hosting itself, where the server runs as the project's own account;
 * on a machine with a key file named in GOOGLE_APPLICATION_CREDENTIALS; and
 * against the local emulators, which need none.
 */
import { getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getMessaging, type Messaging } from "firebase-admin/messaging";

function hasCredentials(): boolean {
  const env = process.env;
  return Boolean(
    env.FIRESTORE_EMULATOR_HOST ||
      env.GOOGLE_APPLICATION_CREDENTIALS ||
      // Set by the hosting on every request-serving instance.
      env.K_SERVICE ||
      env.FIREBASE_CONFIG,
  );
}

function projectId(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT
  );
}

export function adminConfigured(): boolean {
  return hasCredentials() && Boolean(projectId() || process.env.FIREBASE_CONFIG);
}

let app: App | null = null;

function adminApp(): App | null {
  if (!adminConfigured()) return null;
  if (!app) {
    const existing = getApps().find((a) => a.name === "teamisland-server");
    const id = projectId();
    if (existing) {
      app = existing;
    } else {
      app = initializeApp(id ? { projectId: id } : {}, "teamisland-server");
      // Same reason as the client: optional fields are undefined half the time.
      // Set here, where the app is made, because it may only be set once per app
      // and different routes can each load their own copy of this file.
      getFirestore(app).settings({ ignoreUndefinedProperties: true });
    }
  }
  return app;
}

export function getAdminDb(): Firestore | null {
  const a = adminApp();
  return a ? getFirestore(a) : null;
}

export function getAdminAuth(): Auth | null {
  const a = adminApp();
  return a ? getAuth(a) : null;
}

/** The notification service. There is no emulator for it, so locally this is real or nothing. */
export function getAdminMessaging(): Messaging | null {
  const a = adminApp();
  return a ? getMessaging(a) : null;
}
