/** Words a computer player might find in The Long Word. Plain ones, all on the island's list. */
import { fitsGrid, letterGrid, seededOrder } from "@/modules/challenge-engine";

export const COMPUTER_WORDS = [
  "tea", "ten", "ant", "sea", "sit", "net", "rot", "ear", "ate", "eat", "tin", "not", "one", "ion", "oar",
  "rain", "nest", "tent", "road", "seat", "tree", "note", "tone", "rest", "star", "iron", "coat", "tide", "boat",
  "sand", "dirt", "goat", "lion", "rope", "soup", "pear", "line", "moon", "root", "tail", "hair", "wind", "gold",
  "train", "toast", "stone", "ocean", "coast", "paint", "water", "earth", "horse", "tiger", "plant", "onion",
  "chair", "stair", "salad", "ratio", "radio", "notes", "tents", "roast", "trees", "canoe", "eaten", "later",
  "potato", "island", "sailor", "tomato", "strait", "nation", "season", "listen", "orient", "poster",
  "senator", "station", "another", "rations", "traitor", "sandpit", "tension", "nothing", "painter", "general",
  "location", "creation", "relation", "nineteen", "tentacle",
  "blast", "chasm", "claims", "climbs", "hills", "slack", "stick", "talks", "breath", "rating", "break", "taker", "think", "cooler",
  "flame", "force", "marble", "motor", "comet", "income", "mitten", "motion", "notice", "option", "optic", "poem", "coated", "dance",
  "detail", "infect", "metre", "mover", "remove", "tenor", "never", "points", "noted", "posed", "spent", "exited", "tides", "drawn",
  "grand", "handy", "hiding", "third", "wading", "hoist", "pilot", "patio", "party", "split", "tasty", "again", "among", "giant",
  "mango", "mania", "deepen", "indeed", "intend", "depend", "pinned", "events", "giants", "saving", "vines", "sting", "angles", "length",
  "lights", "signal", "thing", "sound", "outing", "using", "tongs", "merely", "namely", "plane", "reply", "meant", "boils", "pilots",
  "pistol", "soils", "spoil", "slips", "lesson", "prison", "reboil", "slope", "spoils", "chews", "creeds", "decks", "piers", "priced",
  "spike", "picked", "letter", "resort", "store", "story", "yells", "matter", "repeat", "temper", "treat", "trump", "tapered", "drain",
  "radial", "trail", "adrift", "fount", "outer", "route", "turnout", "untrue", "tuner", "desire", "dines", "reels", "rinds", "series",
  "winds", "grinds", "rising", "swing", "wring",
];

/** The word this player found, always the same one for the same grid. */
export function computerWord(seed: string, least: number, me: string): string {
  const grid = letterGrid(seed);
  const fits = COMPUTER_WORDS.filter((w) => w.length >= least && fitsGrid(w, grid));
  // Longer ones turn up more: everybody has all day to look.
  const long = fits.filter((w) => w.length >= 5);
  const from = long.length >= 4 ? long : fits;
  return (seededOrder(from, `${seed}:word:${me}`)[0] ?? "").toUpperCase();
}
