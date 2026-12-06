/** Game core public interface. Other modules import from here, never from files inside. */
export * from "./types";
export {
  SEASON_FORMATS,
  LAUNCH_LIBRARY_SIZE,
  planSeason,
  resolveFormat,
  summarisePlan,
  FALLBACK_START_DATE,
  distributeEliminations,
} from "./season";
export { TRIBE_SEEDS, MERGED_TRIBE, splitTribes } from "./tribes";
export type { SplitCandidate, SplitResult, TribeSeed } from "./tribes";
export {
  VAR_FLAGS_PER_SEASON,
  PRICE_PER_PLAYER_CENTS,
  defaultSetup,
  todayISO,
  nextMondayISO,
  gamePriceCents,
  createGame,
  newPlayer,
  voteOut,
  evacuate,
  isInactive,
  activePlayers,
  exilePlayers,
  juryPlayers,
  tribeImbalance,
} from "./game";
export {
  INVITE_CODE_LENGTH,
  INVITE_DAYS_TO_LIVE,
  makeInviteCode,
  normaliseCode,
  isValidCodeShape,
  inviteLink,
  createInvite,
  takenSeats,
  rosterFromPlayers,
  rosterFromInvite,
  remainingSeats,
  joinCheck,
  MAX_CO_ORGANISERS,
  coOrganisers,
  canAddCoOrganiser,
  canChangeRole,
} from "./invites";
export type { Invite, JoinCheck, JoinRefusalReason, Roster, RoleChange } from "./invites";
