"use client";

/**
 * The phone's side of the finale: watch the finale document and the jury vote.
 * Everything that changes them goes through the server.
 */
import { doc, onSnapshot } from "firebase/firestore";
import { FINALE_COUNCIL_ID, type Finale } from "@/modules/finale-sponsors";
import type { LiveCouncil } from "@/modules/voting";
import { getDb } from "./client";
import { paths } from "./collections";

export function watchFinale(
  seasonId: string,
  onChange: (finale: Finale | null) => void,
  onError?: (error: Error) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, paths.finale(seasonId)),
    (snap) => onChange(snap.exists() ? (snap.data() as Finale) : null),
    onError,
  );
}

export function watchJuryVote(
  seasonId: string,
  onChange: (live: LiveCouncil | null) => void,
  onError?: (error: Error) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, `${paths.councils(seasonId)}/${FINALE_COUNCIL_ID}`),
    (snap) => onChange(snap.exists() ? (snap.data() as LiveCouncil) : null),
    onError,
  );
}
