/**
 * The Long Word (A85). Sixteen letters on a four by four grid, and the longest
 * real word you can build from them wins. Each letter on the grid can be used
 * once, in any order.
 *
 * The list of real words lives in `public/words/english.txt`, a megabyte that
 * only this screen needs, so it is fetched when the challenge opens rather than
 * being part of the app. Nothing in it has a capital letter, which is what
 * keeps proper nouns out.
 *
 * Pure and seeded: everybody in the season gets the same grid.
 */
import { mulberry32, seedFrom } from "./generate";

/** Where the list is served from. */
export const WORD_LIST_URL = "/words/english.txt";

/** One of these is in every grid, so there is always something long to find. */
export const PLANTED_WORDS = [
  "adventurous", "alternative", "blacksmiths", "breathtaking", "celebration", "comfortable",
  "competition", "confidential", "conversation", "destination", "disappointed", "environment",
  "expeditions", "handwriting", "hospitality", "imagination", "independent", "information",
  "investigate", "nightingales", "observation", "outstanding", "permanently", "personality",
  "possibility", "precautions", "preparation", "relationship", "responsible", "shipwrecked",
  "storyteller", "temperature", "thunderstorm", "traditional", "transported", "unfortunate",
  "wilderness", "windsurfing",
];

/** Roughly how often each letter turns up, with nothing awkward like Q or Z. */
const FILLER = "EEEEAAAIIOOUTTTNNNRRRSSSLLDDGGMPCHBFWY";

export const GRID_SIZE = 16;

/** Sixteen capital letters, read across then down. */
export function letterGrid(seed: string): string[] {
  const rand = mulberry32(seedFrom(`letters:${seed}`));
  const planted = PLANTED_WORDS[Math.floor(rand() * PLANTED_WORDS.length)].toUpperCase();
  const fill = Array.from({ length: GRID_SIZE - planted.length }, () => FILLER[Math.floor(rand() * FILLER.length)]);
  const out = [...planted, ...fill];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The shortest word that counts. Five, when that is the twist. */
export function shortestWord(twistId: string | undefined): number {
  return twistId === "A85-t1" ? 5 : 3;
}

/** Each letter on the grid is there to be used once. */
export function fitsGrid(word: string, grid: string[]): boolean {
  const left = [...grid];
  for (const ch of word.toUpperCase()) {
    const at = left.indexOf(ch);
    if (at < 0) return false;
    left.splice(at, 1);
  }
  return true;
}

/** Turn the served file into something quick to look a word up in. */
export function wordSet(text: string): ReadonlySet<string> {
  return new Set(text.split(/\r?\n/).filter(Boolean));
}

/** Why a word does not count, in words the player can read, or null when it does. */
export function wordProblem(word: string, grid: string[], least: number, list: ReadonlySet<string>): string | null {
  if (word.length < least) return `Nothing shorter than ${least} letters counts.`;
  if (!fitsGrid(word, grid)) return "Those letters are not all on the grid.";
  return list.has(word.toLowerCase()) ? null : "That one is not on the island's list of words.";
}
