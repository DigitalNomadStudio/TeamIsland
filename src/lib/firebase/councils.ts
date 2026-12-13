"use client";

/**
 * The phone's side of council: watch what has been read out. That is all a
 * phone can do with a council directly. Votes go through the server, because
 * the rules let no phone write or read one.
 */
import { collection, onSnapshot } from "firebase/firestore";
import type { LiveCouncil } from "@/modules/voting";
import { getDb } from "./client";
import { paths } from "./collections";

export function watchCouncils(
  seasonId: string,
  onChange: (councils: LiveCouncil[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, paths.councils(seasonId)),
    (snap) => onChange(snap.docs.map((docSnap) => docSnap.data() as LiveCouncil)),
    onError,
  );
}
