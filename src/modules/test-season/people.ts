/**
 * Who the computer plays, and what they say when a challenge wants words.
 *
 * Nothing here assumes a sport, a job or a place, the same as the rest of the game.
 */
import type { Player, SplitAnswer, Tribe } from "@/modules/game-core";

/** Two people and twelve computer players, unless setup says otherwise. */
export const TEST_SEASON_PLAYERS = 14;
export const TEST_SEASON_COMPUTERS = 12;

/** Enough for two tribes and a merge, and no more than there are computer players for. */
export const TEST_SEASON_SIZE = { fewest: 8, most: 20 };

/** The two numbers somebody picked in setup, brought inside what works. Whoever sets it up always has a spot. */
export function testSeasonSize(players: unknown, computers: unknown): { players: number; computers: number } {
  const whole = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : or);
  const all = Math.min(TEST_SEASON_SIZE.most, Math.max(TEST_SEASON_SIZE.fewest, whole(players, TEST_SEASON_PLAYERS)));
  return { players: all, computers: Math.min(all - 1, Math.max(0, whole(computers, TEST_SEASON_COMPUTERS))) };
}

/** The computer players, by the name everybody sees. The place in the list is the id. */
export const COMPUTER_NAMES = [
  "Mia", "Jonno", "Priya", "Tane", "Dek", "Rosa", "Yusuf", "Bree", "Kofi", "Lena", "Omar", "Skye",
  "Hugo", "Zara", "Nico", "Tess", "Remy", "Ivy", "Arlo", "Cleo",
];

const PREFIX = "computer-";

export const COMPUTER_PLAYERS = COMPUTER_NAMES.map((displayName, i) => ({ id: `${PREFIX}${i + 1}`, displayName }));

/** The next computer players to take a spot, passing over anybody already in and any name already used. */
export function nextComputers(taken: Pick<Player, "id" | "displayName">[], howMany: number) {
  const names = new Set(taken.map((p) => p.displayName.trim().toLowerCase()));
  const ids = new Set(taken.map((p) => p.id));
  return COMPUTER_PLAYERS.filter((c) => !ids.has(c.id) && !names.has(c.displayName.toLowerCase())).slice(0, Math.max(0, howMany));
}

/** A signed-in person's id never looks like this, so nobody real is ever played by the computer. */
export function isComputer(playerId: string): boolean {
  return playerId.startsWith(PREFIX);
}

/**
 * Share the people out between the two tribes as evenly as they go, so that between them
 * they see both sides. Two people always land in different tribes, so one of them is
 * always at council. Changes nothing when they are already even.
 */
export function keepApart(answer: SplitAnswer): SplitAnswer {
  if (!answer.ok || answer.tribes.length !== 2) return answer;
  if (answer.deal && answer.season.split) {
    // Shell Dig: the same, in the deal. The computer players have dug theirs up already.
    const { split } = answer.season;
    const dealt = Object.entries(answer.deal).map(([id, tribeId]) => ({ id, tribeId }));
    const deal = Object.fromEntries(evenOut(dealt, answer.tribes).players.map((p) => [p.id, p.tribeId ?? ""]));
    const dugIds = dealt.map((p) => p.id).filter(isComputer);
    return { ...answer, deal, season: { ...answer.season, split: { ...split, dugIds } } };
  }
  return { ...answer, ...evenOut(answer.players, answer.tribes) };
}

function evenOut<P extends { id: string; tribeId?: string }>(everybody: P[], both: Tribe[]): { players: P[]; tribes: Tribe[] } {
  let players = everybody;
  let tribes = both;
  for (let n = 0; n < players.length; n++) {
    const peopleIn = (tribeId: string) => players.filter((p) => !isComputer(p.id) && p.tribeId === tribeId);
    const [light, heavy] = [...tribes].sort((a, b) => peopleIn(a.id).length - peopleIn(b.id).length);
    if (peopleIn(heavy.id).length - peopleIn(light.id).length < 2) break;
    const goes = peopleIn(heavy.id).at(-1);
    const swap = players.find((p) => isComputer(p.id) && p.tribeId === light.id);
    if (!goes || !swap) break;
    const trade = (id: string) => (id === goes.id ? swap.id : id === swap.id ? goes.id : id);
    players = players.map((p) =>
      p.id === goes.id ? { ...p, tribeId: light.id } : p.id === swap.id ? { ...p, tribeId: heavy.id } : p,
    );
    tribes = tribes.map((t) => ({ ...t, memberIds: t.memberIds.map(trade) }));
  }
  return { players, tribes };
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
  "Somebody left the gate open.",
  "This is my good side.",
  "Ask the crab. It saw everything.",
  "We were told there'd be shade.",
  "It floats. That's all I know.",
  "Not my finest hour.",
  "Hold this and look busy.",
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
