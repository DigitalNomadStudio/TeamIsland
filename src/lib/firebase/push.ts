"use client";

/**
 * Turning notifications on for this phone.
 *
 * Always from a button: a browser only lets a site ask once, and asking before
 * the player knows why wastes it. The phone's address goes under the player's
 * own account, where only they and the server can read it.
 *
 * An iPhone only allows it once the app has been added to the home screen, so
 * `pushState` says so rather than offering a button that cannot work.
 */
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { getDb, getFirebaseApp } from "./client";
import { userPaths } from "./users";

export type PushState =
  /** No database, or no key for the notification service in this build. */
  | "not-set-up"
  /** This browser cannot do it at all. */
  | "unsupported"
  /** An iPhone or iPad that has not added the app to its home screen yet. */
  | "add-to-home-screen"
  /** The player said no, and only their phone's settings can undo it. */
  | "blocked"
  /** Ready to ask. */
  | "ask"
  /** Allowed. Whether this phone is saved is a separate question. */
  | "allowed";

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

function isAppleMobile(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
}

function isInstalled(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Where this phone stands. Read on a tap or in an effect, never in render. */
export async function pushState(): Promise<PushState> {
  if (!getFirebaseApp() || !VAPID_KEY) return "not-set-up";
  if (isAppleMobile() && !isInstalled()) return "add-to-home-screen";
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return "unsupported";
  if (!(await isSupported().catch(() => false))) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" ? "allowed" : "ask";
}

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

/**
 * Ask, then save this phone against the player. Call from a tap only.
 * Returns the state afterwards, so the button can say what happened.
 */
export async function turnOnPush(uid: string): Promise<PushState> {
  const app = getFirebaseApp();
  const db = getDb();
  if (!app || !db || !VAPID_KEY) return "not-set-up";

  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "ask";

  // The same worker that keeps the app opening offline also shows the
  // notifications, so there is one worker, not two fighting over the page.
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) return "ask";

  await setDoc(doc(db, userPaths.device(uid, await sha256(token))), {
    token,
    // A rough label so a player could tell their phones apart one day.
    kind: isAppleMobile() ? "iphone" : /Android/.test(navigator.userAgent) ? "android" : "other",
    savedAt: serverTimestamp(),
  });
  return "allowed";
}
