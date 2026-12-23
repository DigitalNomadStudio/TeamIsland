"use server";

/** A player's own selfie going in, and everybody's coming out. Who is asking comes from the sign-in token. */
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { facesFor, saveSelfieFor } from "@/lib/firebase/selfies-server";

export async function saveSelfie(
  idToken: string,
  seasonId: string,
  image: string,
): Promise<{ ok: boolean; message?: string }> {
  const caller = await whoIsAsking(idToken);
  if (!caller.ok) return caller;
  return saveSelfieFor(caller.db, caller.uid, String(seasonId), image, nowMs());
}

export async function loadFaces(idToken: string, seasonId: string): Promise<Record<string, string> | null> {
  const caller = await whoIsAsking(idToken);
  return caller.ok ? facesFor(caller.db, caller.uid, String(seasonId)) : null;
}
