"use client";

/**
 * The person behind the uid, and the seasons they are in.
 *
 * A player document says what somebody is inside one season. This says who they
 * are across all of them, which is what makes one account work for a coach who
 * runs the under 12s on Saturday and plays in the Thursday night season.
 */
import { collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import type { Membership, UserProfile } from "@/modules/game-core";
import { getDb } from "./client";
import { COLLECTIONS } from "./collections";

const MEMBERSHIPS = "memberships";

export const userPaths = {
  user: (uid: string) => `${COLLECTIONS.users}/${uid}`,
  memberships: (uid: string) => `${COLLECTIONS.users}/${uid}/${MEMBERSHIPS}`,
  membership: (uid: string, seasonId: string) => `${userPaths.memberships(uid)}/${seasonId}`,
  devices: (uid: string) => `${COLLECTIONS.users}/${uid}/devices`,
  device: (uid: string, deviceId: string) => `${COLLECTIONS.users}/${uid}/devices/${deviceId}`,
};

/**
 * Write the profile on every sign-in.
 *
 * Merged, not replaced, so a display name the person has since changed here is
 * not stomped by whatever their Google account still says.
 */
export async function upsertProfile(user: User): Promise<UserProfile | null> {
  const d = getDb();
  if (!d) return null;
  const now = new Date().toISOString();
  const ref = doc(d, userPaths.user(user.uid));
  const existing = await getDoc(ref);

  const profile: UserProfile = {
    id: user.uid,
    displayName: existing.exists()
      ? ((existing.data() as UserProfile).displayName ?? user.displayName ?? "")
      : (user.displayName ?? ""),
    email: user.email,
    photoURL: user.photoURL,
    createdAt: existing.exists() ? (existing.data() as UserProfile).createdAt : now,
    updatedAt: now,
  };

  await setDoc(ref, { ...profile, serverUpdatedAt: serverTimestamp() }, { merge: true });
  return profile;
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const d = getDb();
  if (!d) return null;
  const snap = await getDoc(doc(d, userPaths.user(uid)));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

export async function setDisplayName(uid: string, displayName: string): Promise<void> {
  const d = getDb();
  if (!d) return;
  await setDoc(
    doc(d, userPaths.user(uid)),
    { displayName: displayName.trim(), updatedAt: new Date().toISOString() },
    { merge: true },
  );
}

/** Every season this person is in. No index needed: it hangs off their own document. */
export function watchMySeasons(
  uid: string,
  onChange: (seasons: Membership[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, userPaths.memberships(uid)),
    (snap) => onChange(snap.docs.map((docSnap) => docSnap.data() as Membership)),
    onError,
  );
}
