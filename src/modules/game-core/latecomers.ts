/**
 * Late joiners and replacements. Les's calls, 13 December 2026:
 *
 * - Somebody can come in after the season starts, up until the first council.
 *   After votes have been cast a newcomer walks into a game they had no part in,
 *   so the door shuts when the first council opens.
 * - A late joiner goes into the smaller tribe, so the sides stay as even as
 *   they can.
 * - A replacement takes the place of a dropout who was evacuated: their tribe,
 *   nothing else. They start fresh, with no idols, advantages or reputation
 *   carried over.
 *
 * Payment still gates entry: only somebody who has paid can be brought in. In
 * a one-payment season the organiser's top-up for the extra seat belongs to
 * payments, which is not built; "Mark paid" stands in for it.
 *
 * The organiser brings them in from the roster, choosing a plain late joiner or
 * a replacement for a named dropout. Nothing happens automatically, because
 * only the organiser knows whether the new arrival is meant to fill a gap.
 */
import type { Player, Season, SeasonPlan, Tribe } from "./types";

/** When the first council of the season is, if the plan has one. */
export function firstCouncilAt(plan: Pick<SeasonPlan, "periods">): string | undefined {
  const times = plan.periods
    .map((p) => p.council?.at)
    .filter((at): at is string => Boolean(at))
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  return times[0];
}

/** Whether the door is still open for newcomers at this moment. */
export function lateEntryOpen(season: Pick<Season, "plan">, nowMs: number): boolean {
  const first = firstCouncilAt(season.plan);
  return first === undefined || nowMs < Date.parse(first);
}

/** Paid, in the season, and not on the island yet. */
export function waitingToComeIn(player: Player): boolean {
  return player.role !== "offsider" && player.status === "paid" && !player.tribeId;
}

/** A dropout whose place nobody has taken yet. */
export function openPlace(player: Player): boolean {
  return player.status === "evacuated" && Boolean(player.formerTribeId) && !player.replacedBy;
}

/**
 * The tribe a late joiner goes into: the one with fewest players still in.
 * Level tribes go to the first, so the answer never depends on luck.
 */
export function smallerTribe(tribes: Tribe[], players: Player[]): Tribe | undefined {
  const live = tribes.filter((t) => !t.merged);
  const size = (t: Tribe) =>
    players.filter((p) => p.tribeId === t.id && (p.status === "in" || p.status === "finalist")).length;
  return [...live].sort((a, b) => size(a) - size(b) || a.id.localeCompare(b.id))[0];
}

export type AdmitResult =
  | { ok: true; player: Player; tribe: Tribe; replaced?: Player }
  | { ok: false; message: string };

/**
 * Bring a waiting player onto the island, as a late joiner or, with
 * `replacingId`, in a dropout's place. Pure: the caller writes the result.
 */
export function admit(input: {
  season: Pick<Season, "status" | "merged" | "plan" | "split">;
  players: Player[];
  tribes: Tribe[];
  playerId: string;
  replacingId?: string;
  nowMs: number;
}): AdmitResult {
  const { season, players, tribes, playerId, replacingId, nowMs } = input;
  const newcomer = players.find((p) => p.id === playerId);

  if (season.status !== "running") {
    return { ok: false, message: "Newcomers are brought in once the season is under way. Until then they wait in the lounge." };
  }
  if (season.split && season.split.stage !== "revealed") {
    return { ok: false, message: "The tribes are still being picked. Anybody who has paid is in the pick." };
  }
  if (!lateEntryOpen(season, nowMs)) {
    return { ok: false, message: "The first council has been held, so it is too late to bring anybody new onto the island." };
  }
  if (season.merged) {
    return { ok: false, message: "The tribes have merged, so there is no tribe to put a newcomer in." };
  }
  if (!newcomer) return { ok: false, message: "That player is not in this season." };
  if (!newcomer.paid) return { ok: false, message: `${newcomer.displayName} has not paid yet. Mark them paid first.` };
  if (!waitingToComeIn(newcomer)) return { ok: false, message: `${newcomer.displayName} is already on the island.` };

  let tribe: Tribe | undefined;
  let replaced: Player | undefined;
  if (replacingId) {
    replaced = players.find((p) => p.id === replacingId);
    if (!replaced || !openPlace(replaced)) {
      return { ok: false, message: "That place has already been filled, or nobody left it." };
    }
    tribe = tribes.find((t) => t.id === replaced!.formerTribeId && !t.merged);
    if (!tribe) return { ok: false, message: "The tribe they left is not there any more." };
    replaced = { ...replaced, replacedBy: newcomer.id };
  } else {
    tribe = smallerTribe(tribes, players);
    if (!tribe) return { ok: false, message: "The tribes have not been picked yet." };
  }

  const player: Player = {
    ...newcomer,
    status: "in",
    tribeId: tribe.id,
    ...(replaced ? { replaces: replaced.id } : {}),
  };
  return { ok: true, player, tribe: { ...tribe, memberIds: [...new Set([...tribe.memberIds, player.id])] }, replaced };
}
