/**
 * Season lifecycle: create from setup, launch, and the two ways a player leaves.
 * Pure functions over plain objects; persistence lives in lib/firebase.
 */
import { planSeason } from "./season";
import type { Season, SeasonSetup, Player, PlayerStatus } from "./types";

/**
 * Superseded 6 Dec 2026 and kept only so nothing breaks while the dispute
 * system is unbuilt. VAR is now the bunker: requests belong to a team rather
 * than a player, and one that is upheld comes back. `Player.flagsLeft` is
 * wrong for the same reason. Both go when the bunker is built. See the
 * Decisions table in the PRD.
 */
export const VAR_FLAGS_PER_SEASON = 2;

/**
 * A season is a flat $100, however many people play and whoever pays. Every season
 * is charged separately. Les's call, 23 December 2026; it was $5 a player.
 */
export const SEASON_PRICE_CENTS = 10_000;

/** "YYYY-MM-DD" in local time. Call it from an event handler, never during render. */
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

/**
 * One deadline, one clock.
 *
 * A challenge closes at the same moment for everybody, and it is shown in the
 * island's own time rather than the reader's. A player in Perth and a player
 * in Sydney should read the same "closes Monday 8pm" and neither should think
 * they have three hours the other one hasn't.
 *
 * It is also load-bearing for rendering. The server runs in Singapore and the
 * phones do not, so a date formatted in "whatever timezone this machine is in"
 * comes out differently on each and React fails to hydrate. Pinning the locale
 * is not enough on its own: the timezone has to be pinned too.
 *
 * Should become a season setting the first time a game spans two countries.
 */
export const ISLAND_TIME_ZONE = "Australia/Sydney";

/**
 * Milliseconds since the epoch, for timing a challenge.
 *
 * Here rather than inline because the React purity rule rejects a bare
 * `Date.now()` in anything declared inside a component, event handler or not:
 * it cannot tell that the handler never runs during a render. Reading the clock
 * through a named helper is the same rule the dates already follow — call it
 * from a handler, never during render.
 */
export function nowMs(): number {
  return Date.now();
}

/** An ISO instant, for stamping an entry. Same rule: handlers only. */
export function nowISO(): string {
  return new Date().toISOString();
}

/** The Monday after today. Most pre-seasons start on a Monday. */
export function nextMondayISO(now: Date = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return todayISO(d);
}

/**
 * Defaults hold no date on purpose. Reading the clock during render makes the
 * page unprerenderable, so the setup screen fills the real date in on mount and
 * the planner falls back to FALLBACK_START_DATE until it does.
 */
export function defaultSetup(partial: Partial<SeasonSetup> = {}): SeasonSetup {
  return {
    name: "",
    formatId: "classic",
    playerCount: 20,
    startDate: "",
    councilDay: 3, // Wednesday
    councilTime: "20:00",
    finalistCount: 3,
    exileReturns: 1,
    islandId: "tropical",
    hostId: "hollis",
    packIds: ["sporting-club", "club-ground", "around-town"],
    tribeSplit: "by-challenge",
    paymentMode: "pay-as-you-play",
    inviteTime: "48h",
    finaleMode: "in-person",
    prize: "",
    sponsor: "",
    ...partial,
  };
}

/** Shares are rounded up to this, so nobody is asked for an odd amount. */
const SHARE_STEP_CENTS = 50;

/**
 * One player's share when everybody pays their own way: the season price split
 * over the spots, rounded up to the next 50 cents. The shares always cover the
 * price and usually come to a little more. Les's call, 23 December 2026.
 */
export function playerShareCents(playerCount: number): number {
  const spots = Math.max(1, Math.round(playerCount) || 1);
  return Math.ceil(SEASON_PRICE_CENTS / spots / SHARE_STEP_CENTS) * SHARE_STEP_CENTS;
}

/** "$100", "$7.50". Cents only show when there are some. */
export function formatDollars(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

export function createSeason(
  setup: SeasonSetup,
  organiserId: string,
  options: { id?: string; now?: Date } = {},
): Season {
  const now = (options.now ?? new Date()).toISOString();
  return {
    id: options.id ?? `season_${Math.random().toString(36).slice(2, 10)}`,
    setup,
    status: "draft",
    organiserId,
    plan: planSeason(setup),
    merged: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function newPlayer(seasonId: string, displayName: string, partial: Partial<Player> = {}): Player {
  return {
    id: `player_${Math.random().toString(36).slice(2, 10)}`,
    seasonId,
    displayName,
    role: "player",
    status: "invited",
    reputation: 0,
    flagsLeft: VAR_FLAGS_PER_SEASON,
    photoConsent: false,
    paid: false,
    isTestAccount: false,
    ...partial,
  };
}

const IN_PLAY: PlayerStatus[] = ["in", "finalist"];

/**
 * Voted out at tribal council. Goes to Exile Island while the return duel is
 * still live, otherwise straight onto the jury.
 */
export function voteOut(player: Player, period: number, exileStillOpen: boolean): Player {
  if (!IN_PLAY.includes(player.status)) return player;
  return { ...player, status: exileStillOpen ? "exile" : "jury", leftAtPeriod: period };
}

/**
 * Decision (5 Dec 2026): the organiser evacuates a dropout. Removed at once,
 * no Exile Island place and no jury seat, so it reads as a different event from
 * being voted off. No refund either: the season has started.
 */
export function evacuate(player: Player, period: number): Player {
  if (player.status === "evacuated") return player;
  return {
    ...player,
    status: "evacuated",
    tribeId: undefined,
    leftAtPeriod: period,
    // Kept so a replacement can take their place. See latecomers.ts.
    ...(player.tribeId ? { formerTribeId: player.tribeId } : {}),
  };
}

/** Missed two challenges in a row with no chat activity: flag it to the organiser. */
export function isInactive(
  player: Player,
  history: { submitted: boolean; chatted: boolean }[],
): boolean {
  if (!IN_PLAY.includes(player.status)) return false;
  const lastTwo = history.slice(-2);
  return lastTwo.length === 2 && lastTwo.every((h) => !h.submitted && !h.chatted);
}

export function activePlayers(players: Player[]): Player[] {
  return players.filter((p) => IN_PLAY.includes(p.status));
}

export function exilePlayers(players: Player[]): Player[] {
  return players.filter((p) => p.status === "exile");
}

export function juryPlayers(players: Player[]): Player[] {
  return players.filter((p) => p.status === "jury");
}

/** Pre-merge evacuation leaves tribes uneven. Open question in the PRD. */
export function tribeImbalance(tribeSizes: number[]): number {
  if (tribeSizes.length < 2) return 0;
  return Math.max(...tribeSizes) - Math.min(...tribeSizes);
}
