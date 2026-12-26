/**
 * Firestore layout. One document per entity, seasons at the root and everything
 * that belongs to a season underneath it, so security rules can be written per season.
 *
 * Mirrors the Core data table in the PRD.
 */
export const COLLECTIONS = {
  seasons: "seasons",
  // Subcollections of seasons/{seasonId}
  players: "players",
  tribes: "tribes",
  challenges: "challenges",
  entries: "entries",
  disputes: "disputes",
  chats: "chats",
  messages: "messages", // chats/{chatId}/messages
  idols: "idols",
  selfies: "selfies", // one per player, read through the server
  councils: "councils",
  votes: "votes", // councils/{councilId}/votes
  finale: "finale", // one document, "state": the finale as everybody may read it
  sponsors: "sponsors",
  prizes: "prizes",
  collages: "collages",
  payments: "payments",
  handPicked: "handPicked", // invites the organiser sent to one person each
  standby: "standby",
  // Root collections
  // Invites live at the root so a code can be resolved by somebody who is not
  // a player of that season yet. See firestore.rules.
  invites: "invites",
  islands: "islands",
  hosts: "hosts",
  packs: "packs",
  users: "users",
  feedback: "feedback", // notes left while testing, read through the server
} as const;

export const paths = {
  season: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}`,
  invite: (code: string) => `${COLLECTIONS.invites}/${code}`,
  players: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.players}`,
  player: (seasonId: string, playerId: string) => `${paths.players(seasonId)}/${playerId}`,
  handPicked: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.handPicked}`,
  standby: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.standby}`,
  /** Shell Dig: whose bandana is in which shell. No rule lets a phone read it. */
  shellDeal: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/shells/deal`,
  tribes: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.tribes}`,
  challenges: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.challenges}`,
  entries: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.entries}`,
  chats: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.chats}`,
  messages: (seasonId: string, chatId: string) => `${paths.chats(seasonId)}/${chatId}/${COLLECTIONS.messages}`,
  councils: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.councils}`,
  votes: (seasonId: string, councilId: string) => `${paths.councils(seasonId)}/${councilId}/${COLLECTIONS.votes}`,
  finale: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.finale}/state`,
  idols: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.idols}`,
  selfies: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.selfies}`,
  payments: (seasonId: string) => `${COLLECTIONS.seasons}/${seasonId}/${COLLECTIONS.payments}`,
} as const;
