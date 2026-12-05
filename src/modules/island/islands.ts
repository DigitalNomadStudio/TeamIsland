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
    palette: { night: "#120f0b", sand: "#f1e2bf", fire: "#ff7417", gold: "#ffc142" },
    available: true,
  },
  {
    id: "volcano",
    name: "Volcano",
    feel: "Fire, smoke, danger",
    twist: { name: "Eruption", effect: "A random player loses their vote for a week" },
    palette: { night: "#160a08", sand: "#f0d9c4", fire: "#ff4d16", gold: "#ffb02e" },
    available: false,
  },
  {
    id: "frozen",
    name: "Frozen",
    feel: "Ice, snow, survival",
    twist: { name: "Blizzard", effect: "Chats freeze for an hour" },
    palette: { night: "#0b1320", sand: "#e8f1f8", fire: "#57b6e8", gold: "#9fd8f5" },
    available: false,
  },
  {
    id: "jungle-temple",
    name: "Jungle Temple",
    feel: "Ruins, puzzles, treasure",
    twist: { name: "Hidden chamber", effect: "An escape-room challenge unlocks" },
    palette: { night: "#0d1410", sand: "#e4e0c3", fire: "#c98b2e", gold: "#e6c35c" },
    available: false,
  },
  {
    id: "city",
    name: "City",
    feel: "Streets, rooftops, missions",
    twist: { name: "Rally night", effect: "A clue-chain challenge across town" },
    palette: { night: "#0e0e12", sand: "#eceaf2", fire: "#ff3d7f", gold: "#ffd166" },
    available: false,
  },
];

export const DEFAULT_ISLAND = ISLANDS[0];

export function getIsland(id: string): Island {
  return ISLANDS.find((i) => i.id === id) ?? DEFAULT_ISLAND;
}
