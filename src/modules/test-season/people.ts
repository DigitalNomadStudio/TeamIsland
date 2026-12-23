/**
 * Who the computer plays, and what they say when a challenge wants words.
 *
 * Nothing here assumes a sport, a job or a place, the same as the rest of the game.
 */
import type { Player, SplitAnswer } from "@/modules/game-core";

/** Two people and twelve computer players. */
export const TEST_SEASON_PLAYERS = 14;

/** The computer players, by the name everybody sees. The place in the list is the id. */
export const COMPUTER_NAMES = [
  "Mia", "Jonno", "Priya", "Tane", "Dek", "Rosa", "Yusuf", "Bree", "Kofi", "Lena", "Omar", "Skye",
];

const PREFIX = "computer-";

export const COMPUTER_PLAYERS = COMPUTER_NAMES.map((displayName, i) => ({ id: `${PREFIX}${i + 1}`, displayName }));

/** A signed-in person's id never looks like this, so nobody real is ever played by the computer. */
export function isComputer(playerId: string): boolean {
  return playerId.startsWith(PREFIX);
}

/**
 * Put the two people in different tribes, so that between them they see both sides
 * and one of them is always at council. Changes nothing when they already are, or
 * when there are not exactly two of them.
 */
export function keepApart(answer: SplitAnswer): SplitAnswer {
  if (!answer.ok) return answer;
  const people = answer.players.filter((p) => !isComputer(p.id));
  if (people.length !== 2 || people[0].tribeId !== people[1].tribeId) return answer;
  const [stays, goes] = people;
  const swap = answer.players.find((p) => isComputer(p.id) && p.tribeId !== stays.tribeId);
  if (!swap) return answer;
  const trade = (id: string) => (id === goes.id ? swap.id : id === swap.id ? goes.id : id);
  const move = (p: Player): Player =>
    p.id === goes.id ? { ...p, tribeId: swap.tribeId } : p.id === swap.id ? { ...p, tribeId: goes.tribeId } : p;
  return {
    ...answer,
    players: answer.players.map(move),
    tribes: answer.tribes.map((t) => ({ ...t, memberIds: t.memberIds.map(trade) })),
  };
}

/** Six words or fewer, and nobody's name, so they pass whichever twist is on. */
export const CAPTIONS = [
  "This was not in the brochure.",
  "Day one. Already regretting it.",
  "Nobody tell the host.",
  "We voted. The bird won.",
  "It looked easier on the map.",
  "Smile. Somebody is going home.",
  "I said left. Your other left.",
  "Still better than Monday.",
  "Whoever packed this is out.",
  "The snacks were over there.",
  "Act natural. They are watching.",
  "One of us has a plan.",
  "It was like this already.",
  "Five stars. Would get lost again.",
];

/** Short, and a fair answer to nearly anything, because nobody knows which question it will land on. */
export const ANSWERS = [
  "You would have to ask my sister",
  "A wheelbarrow, twice",
  "Something with far too much cheese",
  "It involved a goose",
  "The back of the old shed",
  "I still say it wasn't my fault",
  "About eleven minutes",
  "Whistling, badly",
  "A very large hat",
  "The long way round, in the rain",
  "Nobody has ever let me forget it",
  "Toast, and I stand by it",
  "A caravan with no door",
  "My cousin's wedding",
  "Three left shoes",
  "Pretending to know the words",
  "Anything with a ladder",
  "The one with the squeaky wheel",
  "Half a sandwich and a torch",
  "Ask me again after breakfast",
  "A pelican, up close",
  "Under the bed, probably",
  "Singing in the car",
  "I came second and I counted it",
];

export const FINAL_WORDS = [
  "I played it straight when I could and crooked when I had to. Vote for the best game, not the nicest person.",
  "I was on the wrong side of more votes than I can count, and I am still here. That was not luck.",
  "Everybody I beat, I beat fair. If you are cross with me, that probably means it worked.",
];
