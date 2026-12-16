/**
 * What a chosen twist does to the main game. The island names it and the app
 * carries it out, so a new island is new words and never new rules.
 * - early-close: the next immunity challenge closes a third early
 * - quiet-hour: the main game's chats shut for an hour on council day
 * - calm: nothing at all, which is sometimes the best move
 */
export type ExileTwistEffect = "early-close" | "quiet-hour" | "calm";

export interface ExileTwist {
  effect: ExileTwistEffect;
  name: string;
  /** What it does, in the words both sides read. */
  words: string;
}

/** The same three choices on every island, in that island's own weather. */
function exileTwists(earlyClose: string, quietHour: string): ExileTwist[] {
  return [
    { effect: "early-close", name: earlyClose, words: "The next immunity challenge closes a third early." },
    {
      effect: "quiet-hour",
      name: quietHour,
      words: "The tribe, private and alliance chats in the main game shut for an hour on council day.",
    },
    { effect: "calm", name: "Calm", words: "Nothing happens to the main game this time." },
  ];
}

/**
 * Islands are full themed packages: artwork, original music, challenge pack and
 * twists. Adding one is data, not code. Tropical ships first; the rest are built
 * after the pilot.
 */
export interface Island {
  id: string;
  name: string;
  feel: string;
  twist: { name: string; effect: string };
  /**
   * Exile Island's two tribes are named out of this pool at random. Never a host's
   * name, never one of the starting tribes, and nothing that assumes a sport.
   */
  exileTribeNames: string[];
  /** What the winning Exile tribe chooses between each week. */
  exileTwists: ExileTwist[];
  /** Palette the whole app themes itself with. */
  palette: { night: string; sand: string; fire: string; gold: string };
  available: boolean;
}

export const ISLANDS: Island[] = [
  {
    id: "tropical",
    name: "Tropical",
    feel: "Classic palms, beach, tiki torches",
    twist: { name: "Storm", effect: "A challenge deadline gets cut short" },
    exileTribeNames: ["Driftwood", "Saltbush", "Pandanus", "Mangrove", "Lagoon", "Monsoon", "Breadfruit", "Sandbar"],
    exileTwists: exileTwists("Storm", "Sea fog"),
    palette: { night: "#120f0b", sand: "#f1e2bf", fire: "#ff7417", gold: "#ffc142" },
    available: true,
  },
  {
    id: "volcano",
    name: "Volcano",
    feel: "Fire, smoke, danger",
    twist: { name: "Eruption", effect: "A random player loses their vote for a week" },
    exileTribeNames: ["Cinder", "Obsidian", "Pumice", "Sulphur", "Basalt", "Crater", "Magma", "Scoria"],
    exileTwists: exileTwists("Tremor", "Ash cloud"),
    palette: { night: "#160a08", sand: "#f0d9c4", fire: "#ff4d16", gold: "#ffb02e" },
    available: false,
  },
  {
    id: "frozen",
    name: "Frozen",
    feel: "Ice, snow, survival",
    twist: { name: "Blizzard", effect: "Chats freeze for an hour" },
    exileTribeNames: ["Glacier", "Tundra", "Icefall", "Aurora", "Snowdrift", "Crevasse", "Hailstone", "Permafrost"],
    exileTwists: exileTwists("Early dark", "Blizzard"),
    palette: { night: "#0b1320", sand: "#e8f1f8", fire: "#57b6e8", gold: "#9fd8f5" },
    available: false,
  },
  {
    id: "jungle-temple",
    name: "Jungle Temple",
    feel: "Ruins, puzzles, treasure",
    twist: { name: "Hidden chamber", effect: "An escape-room challenge unlocks" },
    exileTribeNames: ["Liana", "Orchid", "Jaguar", "Canopy", "Moss", "Serpent", "Cenote", "Vine"],
    exileTwists: exileTwists("Closing door", "Night jungle"),
    palette: { night: "#0d1410", sand: "#e4e0c3", fire: "#c98b2e", gold: "#e6c35c" },
    available: false,
  },
  {
    id: "city",
    name: "City",
    feel: "Streets, rooftops, missions",
    twist: { name: "Rally night", effect: "A clue-chain challenge across town" },
    exileTribeNames: ["Laneway", "Rooftop", "Arcade", "Neon", "Terrace", "Viaduct", "Wharf", "Alley"],
    exileTwists: exileTwists("Last train", "Blackout"),
    palette: { night: "#0e0e12", sand: "#eceaf2", fire: "#ff3d7f", gold: "#ffd166" },
    available: false,
  },
];

export const DEFAULT_ISLAND = ISLANDS[0];

export function getIsland(id: string): Island {
  return ISLANDS.find((i) => i.id === id) ?? DEFAULT_ISLAND;
}
