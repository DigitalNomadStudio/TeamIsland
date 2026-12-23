/**
 * How the computer players dig for Buried Treasure: one at a time, telling the tribe the way,
 * and leaving a real person something to do.
 */
import { directions, follow, muddled, pretendDig, seededOrder, type Dig, type TreasureMap } from "@/modules/challenge-engine";
import { isComputer } from "./people";

/** How often one ends up where it was sent. */
const RIGHT = 0.75;

export interface ComputerDig {
  who: string;
  square: number;
}

/**
 * The next computer player to dig on one map, or null when it is a person's turn or nobody has
 * a dig. Computers stop with half of them still to go so a person can follow their directions,
 * and once somebody has dug they wait to be told the way. `hurry` is Next being pressed: nobody
 * is waited for.
 */
export function computerDig(args: {
  map: TreasureMap;
  digs: Dig[];
  /** Who can dig now, people and computers. */
  ready: string[];
  /** Everybody on this map. */
  players: string[];
  words?: string;
  hurry: boolean;
  seed: string;
}): ComputerDig | null {
  const { map, digs, ready, players, words, hurry, seed } = args;
  const step = `${seed}:${digs.length}`;
  const last = digs[digs.length - 1];
  const computers = ready.filter(isComputer);
  if (computers.length === 0) return null;
  if (!hurry) {
    if (last && !isComputer(last.by) && !last.told && last.next !== null) return null;
    const person = ready.some((id) => !isComputer(id));
    if (person && last && computers.length <= players.filter(isComputer).length / 2) return null;
  }
  const who = seededOrder(computers, step)[0];
  const dug = digs.map((d) => d.square);
  const undug = Array.from({ length: map.columns * map.rows }, (_, n) => n).filter((n) => !dug.includes(n));
  if (undug.length === 0) return null;
  const guess = seededOrder(undug.map(String), step).map(Number)[0];
  const open = (square: number) => (dug.includes(square) ? guess : square);
  if (!last || last.next === null) return { who, square: guess };

  // Sent by a person, it goes exactly where the words say, right or wrong.
  if (!isComputer(last.by)) {
    const to = words ? follow(map, last.square, words) : "lost";
    return { who, square: typeof to === "number" ? open(to) : open(muddled(map, last.square, last.next, dug, step)) };
  }
  // The bag it was sent to has come up since, if somebody else beat it there.
  if (dug.includes(last.next)) return { who, square: guess };
  return { who, square: open(pretendDig(map, dug, last.next, step, RIGHT)) };
}

/** What it says afterwards, as short as anybody would type it. */
export function computerWords(map: TreasureMap, dig: Dig): string {
  const went = dig.bag ? "Got one! \u{1F4B0}" : "Nothing here.";
  return dig.next === null ? went : `${went} Next one's ${directions(map, dig.square, dig.next)}.`;
}
