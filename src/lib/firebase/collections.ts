/**
 * Firestore layout. One document per entity, games at the root and everything
 * that belongs to a game underneath it, so security rules can be written per game.
 *
 * Mirrors the Core data table in the PRD.
 */
export const COLLECTIONS = {
  games: "games",
  // Subcollections of games/{gameId}
  players: "players",
  tribes: "tribes",
  challenges: "challenges",
  entries: "entries",
  disputes: "disputes",
  chats: "chats",
  messages: "messages", // chats/{chatId}/messages
  idols: "idols",
  councils: "councils",
  votes: "votes", // councils/{councilId}/votes
  sponsors: "sponsors",
  prizes: "prizes",
  collages: "collages",
  payments: "payments",
  // Root collections
  // Invites live at the root so a code can be resolved by somebody who is not
  // a player of that game yet. See firestore.rules.
  invites: "invites",
  islands: "islands",
  hosts: "hosts",
  packs: "packs",
  users: "users",
} as const;

export const paths = {
  game: (gameId: string) => `${COLLECTIONS.games}/${gameId}`,
  invite: (code: string) => `${COLLECTIONS.invites}/${code}`,
  players: (gameId: string) => `${COLLECTIONS.games}/${gameId}/${COLLECTIONS.players}`,
  player: (gameId: string, playerId: string) => `${paths.players(gameId)}/${playerId}`,
  tribes: (gameId: string) => `${COLLECTIONS.games}/${gameId}/${COLLECTIONS.tribes}`,
  challenges: (gameId: string) => `${COLLECTIONS.games}/${gameId}/${COLLECTIONS.challenges}`,
  entries: (gameId: string) => `${COLLECTIONS.games}/${gameId}/${COLLECTIONS.entries}`,
  chats: (gameId: string) => `${COLLECTIONS.games}/${gameId}/${COLLECTIONS.chats}`,
  messages: (gameId: string, chatId: string) => `${paths.chats(gameId)}/${chatId}/${COLLECTIONS.messages}`,
  councils: (gameId: string) => `${COLLECTIONS.games}/${gameId}/${COLLECTIONS.councils}`,
  votes: (gameId: string, councilId: string) => `${paths.councils(gameId)}/${councilId}/${COLLECTIONS.votes}`,
  payments: (gameId: string) => `${COLLECTIONS.games}/${gameId}/${COLLECTIONS.payments}`,
} as const;
