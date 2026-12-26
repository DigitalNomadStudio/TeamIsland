"use client";

/**
 * Who is holding the phone.
 *
 * Real accounts, not anonymous ones. The invite link carries the authority,
 * never the identity: whoever opens it signs in as themselves, and the link
 * decides what they get when they arrive. That is what lets one person be a
 * offsider in one season and a player in another, and what stops a cleared
 * browser taking somebody's season away from them.
 *
 * Signing in always happens from a button. Nothing here runs on its own.
 */
import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { firebaseConfigured, getAuthClient, rememberSignedIn } from "./client";
import { upsertProfile } from "./users";

export interface AuthState {
  user: User | null;
  /** Still waiting on Firebase to say who we are. */
  loading: boolean;
  /** False when the project is not configured. The app still has to run. */
  configured: boolean;
}

/** Observes the signed-in user. Never signs anybody in by itself. */
export function useUser(): AuthState {
  const configured = firebaseConfigured();
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({
    user: null,
    loading: configured,
  });

  useEffect(() => {
    const auth = getAuthClient();
    if (!auth) return;
    // onIdTokenChanged, not onAuthStateChanged: a fresh sign-up sets the
    // display name a moment after the account exists, and only a token change
    // tells us about it. Without this the join screen asks a player for a name
    // it already has.
    return onIdTokenChanged(auth, (user) => {
      rememberSignedIn(user !== null);
      setState({ user, loading: false });
    });
  }, []);

  return { ...state, configured };
}

export class NoAuthError extends Error {
  constructor() {
    super("This build has no sign-in behind it yet.");
    this.name = "NoAuthError";
  }
}

/**
 * Turn whatever Firebase threw into something a person can act on.
 * Everything else is "that did not work", because a stranger's screen is the
 * wrong place to explain an auth/internal-error.
 */
export function signInProblem(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/invalid-email":
      return "That does not look like an email address.";
    case "auth/email-already-in-use":
      return "There is already an account on that email. Sign in instead.";
    case "auth/weak-password":
      return "That password is too short. Six characters or more.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "That email and password do not match an account.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "The Google window closed before you finished.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google window. Allow pop-ups and try again.";
    case "auth/operation-not-allowed":
      return "That way of signing in is not switched on for this app yet.";
    case "auth/too-many-requests":
      return "That's a lot of goes in a row. Give it a few minutes.";
    case "auth/network-request-failed":
      return "Could not reach the island. Check your connection.";
    default:
      return "That did not work. Have another go.";
  }
}

async function finish(user: User): Promise<User> {
  await upsertProfile(user);
  return user;
}

export async function signInWithGoogle(): Promise<User> {
  const auth = getAuthClient();
  if (!auth) throw new NoAuthError();
  const credential = await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver);
  return finish(credential.user);
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const auth = getAuthClient();
  if (!auth) throw new NoAuthError();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return finish(credential.user);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<User> {
  const auth = getAuthClient();
  if (!auth) throw new NoAuthError();
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const name = displayName.trim();
  if (name) {
    await updateProfile(credential.user, { displayName: name });
    // Nudges the token so the hook above re-renders with the name attached.
    await credential.user.getIdToken(true);
  }
  return finish(credential.user);
}

/**
 * Send a link for setting a new password. An address nobody has used looks the same as
 * one somebody has, so this can't be used to find out who has an account.
 */
export async function sendNewPasswordLink(email: string): Promise<void> {
  const auth = getAuthClient();
  if (!auth) throw new NoAuthError();
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error) {
    if ((error as { code?: string })?.code !== "auth/user-not-found") throw error;
  }
}

export async function signOutNow(): Promise<void> {
  const auth = getAuthClient();
  if (auth) await signOut(auth);
}
