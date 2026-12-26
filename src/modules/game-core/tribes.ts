/**
 * Tribe split. How the players become their initial teams, chosen at setup:
 * - shell-dig: dealt at random, and everybody digs up a shell with their own bandana in it
 * - by-challenge: a quick first challenge decides the two tribe captains, who then pick their teams
 * - convener: the organiser sets the teams themselves
 * - random
 * - ai-balanced: spreads skill and any grouping the organiser cares about evenly
 */
import type { Tribe, TribeSplitMode } from "./types";

export interface SplitCandidate {
  id: string;
  displayName: string;
  /** 1-10. Coach's call, or last season's reputation. */
  skill?: number;
  /** Anything we want spread evenly: "m", "f", "keeper", "junior". */
  group?: string;
}

export interface TribeSeed {
  name: string;
  colour: string;
  /** The bandana colour in words, for the host and for anybody who cannot see the swatch. */
  colourName: string;
}

/** Generic island tribe names. Nothing borrowed from the TV show. */
export const TRIBE_SEEDS: TribeSeed[] = [
  { name: "Ember", colour: "#ff7417", colourName: "orange" },
  { name: "Tide", colour: "#2f7fa8", colourName: "blue" },
  { name: "Stone", colour: "#8a8577", colourName: "grey" },
  { name: "Frond", colour: "#5d8a3a", colourName: "green" },
];

/** Les's call, 20 December 2026: the bandanas in the shells are red and blue. */
export const SHELL_SEEDS: TribeSeed[] = [
  { name: "Ember", colour: "#e02f2c", colourName: "red" },
  { name: "Tide", colour: "#2b84dd", colourName: "blue" },
];

export const MERGED_TRIBE: TribeSeed = { name: "One Island", colour: "#ffc142", colourName: "gold" };

/**
 * Exile Island's two bandanas. They read as a pair, and neither can be mistaken
 * for the merged tribe or a starting tribe on the big screen. The names come
 * from the island's own pool, so they are not here.
 */
export const EXILE_COLOURS: Omit<TribeSeed, "name">[] = [
  { colour: "#e0607e", colourName: "pink" },
  { colour: "#8f6fd1", colourName: "violet" },
];

/** A bandana colour in words. Empty when the colour is not one of ours. */
export function bandanaName(colour: string): string {
  const c = colour.toLowerCase();
  return [...TRIBE_SEEDS, ...SHELL_SEEDS, MERGED_TRIBE, ...EXILE_COLOURS].find((s) => s.colour === c)?.colourName ?? "";
}

/** Deterministic RNG so a split can be replayed and audited. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const rand = mulberry32(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface SplitResult {
  mode: TribeSplitMode;
  /** Empty when the mode needs the first challenge to run before picking. */
  tribes: Omit<Tribe, "seasonId">[];
  /** True when the split needs something to happen first: a challenge, or the organiser. */
  pending: boolean;
  note: string;
}

/**
 * Snake draft keeps both tribes even on skill: 1-2-2-1-1-2...
 * Candidates are bucketed by group first so each group is spread across tribes.
 */
function balancedOrder(candidates: SplitCandidate[], seed: number): SplitCandidate[] {
  const groups = new Map<string, SplitCandidate[]>();
  for (const c of candidates) {
    const key = c.group ?? "_";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(c);
  }
  const ordered: SplitCandidate[] = [];
  for (const bucket of groups.values()) {
    bucket.sort((a, b) => (b.skill ?? 5) - (a.skill ?? 5) || a.id.localeCompare(b.id));
    ordered.push(...bucket);
  }
  // Interleave the buckets so a tribe never gets one whole group.
  const byGroup = [...groups.values()].map((b) =>
    [...b].sort((a, b2) => (b2.skill ?? 5) - (a.skill ?? 5) || a.id.localeCompare(b2.id)),
  );
  const woven: SplitCandidate[] = [];
  let i = 0;
  while (woven.length < candidates.length) {
    for (const bucket of byGroup) if (bucket[i]) woven.push(bucket[i]);
    i++;
    if (i > candidates.length) break;
  }
  return woven.length === candidates.length ? woven : shuffle(ordered, seed);
}

export function splitTribes(
  candidates: SplitCandidate[],
  mode: TribeSplitMode,
  options: { tribeCount?: number; seed?: number } = {},
): SplitResult {
  const tribeCount = Math.max(2, options.tribeCount ?? 2);
  const seed = options.seed ?? 7;
  const seeds = (mode === "shell-dig" ? SHELL_SEEDS : TRIBE_SEEDS).slice(0, tribeCount);

  const empty = seeds.map((s, i) => ({
    id: `tribe-${i + 1}`,
    name: s.name,
    colour: s.colour,
    memberIds: [] as string[],
    merged: false,
  }));

  if (mode === "by-challenge" || mode === "convener") {
    return {
      mode,
      tribes: empty,
      pending: true,
      note:
        mode === "by-challenge"
          ? "The first challenge decides the two tribe captains. They pick their teams one by one."
          : "Waiting on the convener to put the teams together.",
    };
  }

  const order = mode === "ai-balanced" ? balancedOrder(candidates, seed) : shuffle(candidates, seed);
  const tribes = empty.map((t) => ({ ...t, memberIds: [] as string[] }));

  // Snake draft: forwards then backwards, so neither tribe gets every top pick.
  let cursor = 0;
  let direction = 1;
  for (const candidate of order) {
    tribes[cursor].memberIds.push(candidate.id);
    if (tribeCount === 1) continue;
    const next = cursor + direction;
    if (next < 0 || next >= tribeCount) direction *= -1;
    else cursor = next;
  }

  return {
    mode,
    tribes,
    pending: false,
    note:
      mode === "ai-balanced"
        ? "Spread by group and skill with a snake draft, so neither tribe is stacked."
        : "Drawn at random from a fixed seed, so the split can be replayed.",
  };
}
