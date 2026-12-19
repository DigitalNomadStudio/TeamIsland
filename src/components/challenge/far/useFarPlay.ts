"use client";

/** What is behind the buttons of Faraway Friends in a live season: the server, asked as this player. */
import { useCallback, type Dispatch, type SetStateAction } from "react";
import type { User } from "firebase/auth";
import { entryIdFor, getChallenge } from "@/modules/challenge-engine";
import type { ChallengeBoard } from "@/app/season/[id]/challenges/actions";
import { checkMyLink, loadFarPhoto, makeMyLink, takeDownPhoto } from "@/app/season/[id]/challenges/far-actions";
import type { FarPlay } from "./FarLink";

const SIGNED_OUT = "Sign in again.";

export function useFarPlay({
  user,
  seasonId,
  instanceId,
  board,
  setBoard,
  reload,
}: {
  user: User | null | undefined;
  seasonId: string;
  instanceId: string;
  board: ChallengeBoard | null;
  setBoard: Dispatch<SetStateAction<ChallengeBoard | null>>;
  /** Fetch the whole board again. */
  reload: () => Promise<void>;
}): FarPlay & { load: (entryId: string) => Promise<string | null>; remove: (entryId: string) => Promise<string | null> } {
  // The same function from one render to the next, so the wait between looks isn't restarted.
  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const answer = await checkMyLink(await user.getIdToken(), seasonId, instanceId);
      if (!answer.ok) return;
      // Links are thrown away at the close, so one that has gone means the results are in.
      if (!answer.mine.token) return await reload();
      setBoard((was) => (was ? { ...was, far: answer.mine } : was));
    } catch {
      // No signal. It looks again shortly.
    }
  }, [user, seasonId, instanceId, setBoard, reload]);

  const load = async (entryId: string) => (user ? loadFarPhoto(await user.getIdToken(), seasonId, entryId) : null);

  async function remove(entryId: string): Promise<string | null> {
    if (!user) return SIGNED_OUT;
    const answer = await takeDownPhoto(await user.getIdToken(), seasonId, entryId);
    return answer.ok ? null : answer.message;
  }

  const junior = board?.instance && getChallenge(board.instance.challengeId)?.audience === "juniors";
  const myEntry = user ? entryIdFor(instanceId, user.uid) : "";
  return {
    mine: board?.far ?? { photo: "none" },
    from: junior ? "town" : "here",
    buzz: user?.uid,
    urlFor: (token) => `${window.location.origin}/c/${token}`,
    makeLink: async (place) => {
      if (!user) return { ok: false, message: SIGNED_OUT };
      const answer = await makeMyLink(await user.getIdToken(), seasonId, instanceId, place);
      if (answer.ok) setBoard((was) => (was ? { ...was, far: { photo: "none", ...was.far, token: answer.token } } : was));
      return answer;
    },
    refresh,
    loadPhoto: () => load(myEntry),
    takeDown: async () => {
      const refusal = await remove(myEntry);
      if (!refusal) await refresh();
      return refusal;
    },
    load,
    remove,
  };
}
