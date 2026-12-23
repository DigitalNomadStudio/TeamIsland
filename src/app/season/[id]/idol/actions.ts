"use server";

/** The secret puzzle, and playing a hidden idol. Who is asking comes from the sign-in token. */
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import {
  guessFor,
  idolAtCouncilFor,
  idolViewFor,
  openPuzzleFor,
  playIdolFor,
  type IdolAtCouncil,
  type IdolView,
} from "@/lib/firebase/idols-server";

const NOTHING: IdolView = { stage: "nothing", held: 0 };

export async function myIdol(idToken: string, seasonId: string): Promise<IdolView> {
  const who = await whoIsAsking(idToken);
  return who.ok ? idolViewFor(who.db, who.uid, seasonId, nowMs()) : NOTHING;
}

export async function openIdolPuzzle(idToken: string, seasonId: string): Promise<IdolView> {
  const who = await whoIsAsking(idToken);
  return who.ok ? openPuzzleFor(who.db, who.uid, seasonId, nowMs()) : NOTHING;
}

export async function guessIdol(idToken: string, seasonId: string, words: string): Promise<IdolView & { wrong?: boolean }> {
  const who = await whoIsAsking(idToken);
  return who.ok ? guessFor(who.db, who.uid, seasonId, String(words), nowMs()) : NOTHING;
}

export async function myIdolAtCouncil(idToken: string, seasonId: string, councilId: string): Promise<IdolAtCouncil> {
  const who = await whoIsAsking(idToken);
  return who.ok ? idolAtCouncilFor(who.db, who.uid, seasonId, councilId) : { held: 0, played: false };
}

export async function playIdol(
  idToken: string,
  seasonId: string,
  councilId: string,
): Promise<{ ok: boolean; message?: string }> {
  const who = await whoIsAsking(idToken);
  return who.ok ? playIdolFor(who.db, who.uid, seasonId, councilId, nowMs()) : who;
}
