/**
 * The tribe split as it happens in a real season: the organiser starts the
 * season, and the paid players become two tribes the way the setup said.
 *
 * `splitTribes` (tribes.ts) is the maths of a split. This file is the season's
 * side of it: who is in the pool, when a season can start, the captains taking
 * turns, the organiser putting the teams together, and the moment it is done.
 *
 * - Random and balanced splits land the moment the season starts.
 * - Shell Dig: dealt in secret when the season starts. Everybody digs up their own
 *   bandana, and both tribes show once the last shell is open, or a day later.
 * - By challenge: a quick first challenge decides the two captains, and they
 *   pick one player at a time, turn about, the challenge winner first. Until
 *   challenge results are saved on the server, whoever runs the season names
 *   the two captains from the result.
 * - Convener picks: the organiser places everybody and reveals it in one go, so
 *   nobody watches a half-made team.
 *
 * Whoever runs the season can make a pick for a captain who has gone quiet.
 * A captain who never picks would otherwise hold up the whole island.
 *
 * Pure: every function takes the season as it is and hands back what changes.
 * The caller writes it, in one transaction.
 */
import { waitingToComeIn } from "./latecomers";
import { bandanaName, splitTribes, type SplitCandidate } from "./tribes";
import type { Player, Season, SeasonSplit, Tribe } from "./types";

/** The PRD's two tribes. */
export const TRIBE_COUNT = 2;

/** The fewest paid players a season can start with: two a tribe. */
export const MIN_PLAYERS_TO_START = 4;

/** Paid, playing, and not in a tribe yet: the players the split shares out. */
export function splitPool(players: Player[]): Player[] {
  return players.filter(waitingToComeIn).sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/** Holding a spot but not paid, so not in the split. They can come in later, up to the first council. */
export function unpaidPlayers(players: Player[]): Player[] {
  return players.filter((p) => p.role !== "offsider" && !p.paid && p.status === "invited");
}

/** Whether the tribes are settled. A season with no split on it predates this and counts as settled. */
export function tribesSet(season: Pick<Season, "split">): boolean {
  return !season.split || season.split.stage === "revealed";
}

/** A fixed seed from the season, so a random split can be replayed and audited. */
export function splitSeed(seasonId: string): number {
  let h = 2166136261;
  for (const ch of seasonId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export type StartCheck =
  | { ok: true; pool: number; unpaid: number }
  | { ok: false; message: string; pool: number; unpaid: number };

/** Can the organiser start the season now? */
export function startCheck(season: Pick<Season, "status">, players: Player[]): StartCheck {
  const pool = splitPool(players).length;
  const unpaid = unpaidPlayers(players).length;
  if (season.status !== "inviting" && season.status !== "draft") {
    return { ok: false, message: "This season has already started.", pool, unpaid };
  }
  if (pool < MIN_PLAYERS_TO_START) {
    return {
      ok: false,
      message: `At least ${MIN_PLAYERS_TO_START} players need to have paid before the season can start. ${pool} so far.`,
      pool,
      unpaid,
    };
  }
  return { ok: true, pool, unpaid };
}

/** The season as the split sees it. */
export interface SplitWorld {
  season: Season;
  players: Player[];
  tribes: Tribe[];
  /** Shell Dig: which tribe's bandana is in whose shell. The server's secret until the end. */
  deal?: ShellDeal;
}

/** Player id to tribe id. */
export type ShellDeal = Record<string, string>;

export interface SplitChange {
  season: Season;
  /** Only the players whose tribe or status changed. */
  players: Player[];
  /** Every tribe, as it now stands. */
  tribes: Tribe[];
  /** True when this change finished the split: time for the reveal. */
  revealed: boolean;
  /** Shell Dig has just been dealt. Kept where no phone can read it. */
  deal?: ShellDeal;
}

export type SplitAnswer = ({ ok: true } & SplitChange) | { ok: false; message: string };

const refuse = (message: string): SplitAnswer => ({ ok: false, message });

/** Put a player in a tribe. They are on the island from here. */
function place(player: Player, tribe: Tribe): { player: Player; tribe: Tribe } {
  return {
    player: { ...player, tribeId: tribe.id, status: "in" },
    tribe: { ...tribe, memberIds: [...new Set([...tribe.memberIds, player.id])] },
  };
}

/** Everybody has a tribe. */
function revealed(world: SplitWorld, split: SeasonSplit, changed: Player[], tribes: Tribe[], at: string): SplitAnswer {
  return {
    ok: true,
    season: { ...world.season, split: { ...split, stage: "revealed", revealedAt: at }, updatedAt: at },
    players: changed,
    tribes,
    revealed: true,
  };
}

/** A pick, or the captains taking their tribes: revealed once nobody is left to pick. */
function afterPick(world: SplitWorld, split: SeasonSplit, changed: Player[], tribes: Tribe[], at: string): SplitAnswer {
  const after = world.players.map((p) => changed.find((c) => c.id === p.id) ?? p);
  if (splitPool(after).length === 0) return revealed(world, split, changed, tribes, at);
  return { ok: true, season: { ...world.season, split, updatedAt: at }, players: changed, tribes, revealed: false };
}

/**
 * The organiser starts the season. Random and balanced splits land now; the
 * other two make the empty tribes and wait on the captains or the organiser.
 */
export function startSeason(world: SplitWorld, at: string): SplitAnswer {
  const { season, players } = world;
  const check = startCheck(season, players);
  if (!check.ok) return refuse(check.message);

  const mode = season.setup.tribeSplit;
  const pool = splitPool(players);
  const candidates: SplitCandidate[] = pool.map((p) => ({ id: p.id, displayName: p.displayName }));
  const result = splitTribes(candidates, mode, { tribeCount: TRIBE_COUNT, seed: splitSeed(season.id) });
  const tribes: Tribe[] = result.tribes.map((t) => ({ ...t, seasonId: season.id }));

  const started: Season = { ...season, status: "running" };
  if (result.pending) {
    const split: SeasonSplit = {
      mode,
      stage: mode === "by-challenge" ? "captains" : "convener",
      startedAt: at,
      picks: [],
    };
    return { ok: true, season: { ...started, split, updatedAt: at }, players: [], tribes, revealed: false };
  }

  if (mode === "shell-dig") {
    return {
      ok: true,
      season: { ...started, split: { mode, stage: "digging", startedAt: at, picks: [], dugIds: [] }, updatedAt: at },
      players: [],
      tribes: tribes.map((t) => ({ ...t, memberIds: [] })),
      revealed: false,
      deal: Object.fromEntries(tribes.flatMap((t) => t.memberIds.map((id) => [id, t.id]))),
    };
  }

  const changed = pool.map((p) => {
    const tribe = tribes.find((t) => t.memberIds.includes(p.id)) as Tribe;
    return place(p, tribe).player;
  });
  // A random or balanced split goes straight to the reveal: there is nothing to watch.
  return revealed({ ...world, season: started }, { mode, stage: "revealed", startedAt: at, picks: [] }, changed, tribes, at);
}

/** How long everybody has to dig before the rest of the shells are opened for them. */
export const DIG_HOURS = 24;

/** Everybody still to open their shell. */
export function stillDigging(season: Pick<Season, "split">, players: Player[]): Player[] {
  if (season.split?.stage !== "digging") return [];
  const dug = season.split.dugIds ?? [];
  return splitPool(players).filter((p) => !dug.includes(p.id));
}

/** Time to stop waiting: a day has gone, or the first challenge is about to need two tribes. */
export function digIsOver(season: Pick<Season, "split" | "plan">, nowMs: number): boolean {
  if (season.split?.stage !== "digging") return false;
  const began = Date.parse(season.split.startedAt);
  const first = Date.parse(season.plan?.periods[0]?.challenges[0]?.opensAt ?? "");
  return nowMs >= began + DIG_HOURS * 3_600_000 || (first > began && nowMs >= first);
}

/** Somebody has found their own shell. The last one in shows everybody both tribes. */
export function openShell(world: SplitWorld, playerId: string, at: string): SplitAnswer {
  const split = world.season.split;
  if (!split || split.stage !== "digging") return refuse("The digging is over.");
  if (!splitPool(world.players).some((p) => p.id === playerId)) return refuse("There is no shell with your name on it.");
  const season = { ...world.season, split: { ...split, dugIds: [...new Set([...(split.dugIds ?? []), playerId])] }, updatedAt: at };
  if (stillDigging(season, world.players).length === 0) return endDig({ ...world, season }, at);
  return { ok: true, season, players: [], tribes: world.tribes, revealed: false };
}

/** Both tribes, now. Anybody who never dug gets the bandana that was waiting for them. */
export function endDig(world: SplitWorld, at: string): SplitAnswer {
  const split = world.season.split;
  if (!split || split.stage !== "digging") return refuse("The digging is over.");
  let tribes = [...world.tribes].sort((a, b) => a.id.localeCompare(b.id));
  const pool = splitPool(world.players);
  // Anybody who paid after the deal goes last, wherever there are fewer.
  const dealt = (p: Player) => tribes.some((t) => t.id === world.deal?.[p.id]);
  const changed = [...pool.filter(dealt), ...pool.filter((p) => !dealt(p))].map((p) => {
    const smallest = [...tribes].sort((a, b) => a.memberIds.length - b.memberIds.length)[0];
    const placed = place(p, tribes.find((t) => t.id === world.deal?.[p.id]) ?? smallest);
    tribes = tribes.map((t) => (t.id === placed.tribe.id ? placed.tribe : t));
    return placed.player;
  });
  return revealed(world, split, changed, tribes, at);
}

/**
 * The first challenge is in: the top two are the captains, the winner first.
 * Each takes a tribe and the picking starts.
 */
export function chooseCaptains(world: SplitWorld, captainIds: string[], at: string): SplitAnswer {
  const split = world.season.split;
  if (!split || split.stage !== "captains") return refuse("The captains have already been chosen.");
  if (captainIds.length !== TRIBE_COUNT || new Set(captainIds).size !== TRIBE_COUNT) {
    return refuse("Choose two different captains.");
  }
  const pool = splitPool(world.players);
  const captains = captainIds.map((id) => pool.find((p) => p.id === id));
  if (captains.some((c) => !c)) return refuse("A captain has to be a paid player who is not in a tribe yet.");

  const tribes = [...world.tribes].sort((a, b) => a.id.localeCompare(b.id));
  if (tribes.length < TRIBE_COUNT) return refuse("The tribes are not there to lead.");
  const changed: Player[] = [];
  const nextTribes = tribes.map((t, i) => {
    if (i >= TRIBE_COUNT) return t;
    const placed = place(captains[i] as Player, t);
    changed.push(placed.player);
    return placed.tribe;
  });
  return afterPick(world, { ...split, stage: "picking", captainIds: [...captainIds], picks: [] }, changed, nextTribes, at);
}

/** Whose pick it is: turn about, the first captain first. Null when nobody is picking. */
export function whoseTurn(
  season: Pick<Season, "split">,
  tribes: Tribe[],
): { captainId: string; tribe: Tribe } | null {
  const split = season.split;
  if (!split || split.stage !== "picking" || !split.captainIds?.length) return null;
  const captainId = split.captainIds[split.picks.length % split.captainIds.length];
  const tribe = tribes.find((t) => t.memberIds.includes(captainId));
  return tribe ? { captainId, tribe } : null;
}

/**
 * A captain picks one player. `runsSeason` lets the organiser or an offsider
 * pick for the captain whose turn it is.
 */
export function makePick(
  world: SplitWorld,
  pick: { by: string; playerId: string; runsSeason: boolean },
  at: string,
): SplitAnswer {
  const split = world.season.split;
  if (!split || split.stage !== "picking") return refuse("Nobody is picking right now.");
  const turn = whoseTurn(world.season, world.tribes);
  if (!turn) return refuse("Nobody is picking right now.");
  if (pick.by !== turn.captainId && !pick.runsSeason) {
    const name = world.players.find((p) => p.id === turn.captainId)?.displayName ?? "the other captain";
    return refuse(`It is ${name}'s pick.`);
  }
  const player = splitPool(world.players).find((p) => p.id === pick.playerId);
  if (!player) return refuse("That player has already been picked.");

  const placed = place(player, turn.tribe);
  const tribes = world.tribes.map((t) => (t.id === turn.tribe.id ? placed.tribe : t));
  const picks = [...split.picks, { playerId: player.id, tribeId: turn.tribe.id, by: pick.by }];
  return afterPick(world, { ...split, picks }, [placed.player], tribes, at);
}

/** The organiser's teams, checked before anybody sees them. Null when they will do. */
export function placementProblem(
  pool: Player[],
  tribes: Tribe[],
  placements: Record<string, string>,
): string | null {
  const unplaced = pool.filter((p) => !placements[p.id]);
  if (unplaced.length > 0) {
    return unplaced.length === 1
      ? `${unplaced[0].displayName} is not in a tribe yet.`
      : `${unplaced.length} players are not in a tribe yet.`;
  }
  for (const [playerId, tribeId] of Object.entries(placements)) {
    if (!pool.some((p) => p.id === playerId)) return "Somebody on the list is already in a tribe, or not in the season.";
    if (!tribes.some((t) => t.id === tribeId)) return "That tribe is not there.";
  }
  const empty = tribes.find((t) => !Object.values(placements).includes(t.id));
  if (empty) return `${empty.name} has nobody in it.`;
  return null;
}

/** The organiser has put the teams together. Everybody is placed at once, and revealed. */
export function convene(world: SplitWorld, placements: Record<string, string>, at: string): SplitAnswer {
  const split = world.season.split;
  if (!split || split.stage !== "convener") return refuse("The teams are not waiting on the organiser.");
  const pool = splitPool(world.players);
  const problem = placementProblem(pool, world.tribes, placements);
  if (problem) return refuse(problem);

  let tribes = world.tribes;
  const changed = pool.map((p) => {
    const tribe = tribes.find((t) => t.id === placements[p.id]) as Tribe;
    const placed = place(p, tribe);
    tribes = tribes.map((t) => (t.id === tribe.id ? placed.tribe : t));
    return placed.player;
  });
  return revealed(world, split, changed, tribes, at);
}

/** The tribe somebody is in, if any. */
/**
 * The tribe somebody is in now. An old tribe keeps its list after the merge, so a
 * player can be on three: the Exile tribe wins, then the merged one, then the
 * tribe they started in.
 */
export function tribeOf(tribes: Tribe[], playerId: string): Tribe | undefined {
  const theirs = tribes.filter((t) => t.memberIds.includes(playerId));
  return theirs.find((t) => t.exile) ?? theirs.find((t) => t.merged) ?? theirs[0];
}

/**
 * What the host is handed at the reveal, under the duty's own labels: the
 * names, the bandanas, and who is in each. Nothing about how it was decided.
 */
export function revealFacts(tribes: Tribe[], players: Player[]): Record<string, string> {
  const live = tribes.filter((t) => !t.merged).sort((a, b) => a.id.localeCompare(b.id));
  const name = (id: string) => players.find((p) => p.id === id)?.displayName ?? "";
  return {
    "Both tribe names": live.map((t) => t.name).join(" and "),
    "Both bandana colours": live.map((t) => `${t.name} ${bandanaName(t.colour) || t.colour}`).join(", "),
    "Who is in each": live
      .map((t) => `${t.name}: ${t.memberIds.map(name).filter(Boolean).join(", ")}`)
      .join(". "),
  };
}
