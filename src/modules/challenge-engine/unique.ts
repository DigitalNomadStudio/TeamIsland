/**
 * Am I Unique (A109). Les's idea, 21 December 2026, from a game going round online
 * where a rare right answer scores more than a common one. Ours measures rare against
 * the people in the season rather than against millions of strangers, so it is a game
 * about knowing your group: what will everybody else pick, and how do you stay away
 * from it?
 *
 * Seven questions, each with a full list of answers to choose from, so there is no
 * spelling to argue about and no making up a nonsense answer nobody else could give.
 * The fewer people who chose your answer, the more it scores.
 *
 * Pure and seeded. The lists run roughly from the answer most people think of first
 * to the ones hardly anybody does, which is only used to make the pretend players in
 * the try-it version behave like people.
 */
import { mulberry32, seedFrom, seededOrder } from "./generate";

export interface UniqueQuestion {
  /** Kept on the answer, so it must not move. */
  id: string;
  asks: string;
  /** The right ones. Once a question is dealt, the wrong ones are mixed in with them. */
  answers: string[];
  /** On the list to catch people out. Picking one scores nothing, even alone. */
  wrong: string[];
}

/**
 * Island questions with a few obvious answers that pull people in, which is what
 * makes staying away from them hard. Nothing about sport or work, and fine for a
 * nine-year-old.
 *
 * Every list has three wrong answers in it on purpose (Les's call, 21 December 2026).
 * The twist warns that not all answers are correct, so people take longer to read the
 * list, and a wrong one scores nothing.
 */
export const UNIQUE_QUESTIONS: UniqueQuestion[] = [
  {
    id: "washes-up",
    asks: "Something that washes up on a beach",
    answers: [
      "Seaweed", "Shell", "Bottle", "Driftwood", "Jellyfish", "Coconut", "Thong", "Rubbish", "Message in a bottle",
      "Crab", "Starfish", "Rope", "Fishing net", "Buoy", "Cuttlefish bone", "Sea glass", "Pumice", "Plastic duck",
      "Surfboard", "Shipping container", "Whale",
    ],
    wrong: ["Treasure chest", "Snowman", "Campfire"],
  },
  {
    id: "island-animal",
    asks: "An animal you'd find on a tropical island",
    answers: [
      "Monkey", "Parrot", "Crab", "Turtle", "Snake", "Lizard", "Seagull", "Iguana", "Gecko", "Fruit bat", "Pig",
      "Goat", "Frog", "Tortoise", "Mongoose", "Hermit crab", "Toucan", "Flamingo", "Pelican", "Komodo dragon",
      "Lemur", "Tree kangaroo",
    ],
    wrong: ["Polar bear", "Moose", "Yak"],
  },
  {
    id: "take-one",
    asks: "One thing you'd take to a desert island",
    answers: [
      "Knife", "Water", "Phone", "Lighter", "Book", "Tent", "Hat", "Sunscreen", "Rope", "Fishing rod", "Torch",
      "Axe", "Blanket", "Pillow", "Guitar", "Satellite phone", "Boat", "Chocolate", "Toothbrush", "Mirror",
      "Hammock", "Pet dog", "Teddy bear", "Coffee",
    ],
    wrong: ["Sand", "Seawater", "A parking ticket"],
  },
  {
    id: "island-fruit",
    asks: "A fruit that grows on an island",
    answers: [
      "Banana", "Coconut", "Pineapple", "Mango", "Papaya", "Passionfruit", "Lime", "Guava", "Lychee", "Orange",
      "Breadfruit", "Dragon fruit", "Star fruit", "Jackfruit", "Lemon", "Avocado", "Fig", "Rambutan", "Durian",
      "Mangosteen", "Custard apple", "Tamarind",
    ],
    wrong: ["Carrot", "Potato", "Broccoli"],
  },
  {
    id: "any-island",
    asks: "An island, or a group of islands",
    answers: [
      "Tasmania", "Bali", "Hawaii", "Fiji", "New Zealand", "Fraser Island (K'gari)", "Rottnest", "Phillip Island",
      "Kangaroo Island", "Magnetic Island", "Hamilton Island", "Lord Howe", "Norfolk Island", "Thursday Island",
      "Sri Lanka", "Madagascar", "Greenland", "Iceland", "Ireland", "Great Britain", "Japan", "Cuba", "Jamaica",
      "Sicily", "Crete", "Santorini", "Tahiti", "Samoa", "Tonga", "Vanuatu", "Galapagos", "Easter Island",
      "Borneo", "Java", "Phuket", "Zanzibar", "Mauritius", "Malta", "Christmas Island", "Tuvalu", "Nauru", "Kiribati",
    ],
    wrong: ["Switzerland", "Nepal", "Paris"],
  },
  {
    id: "raft",
    asks: "Something you could build a raft from",
    answers: [
      "Logs", "Bamboo", "Barrels", "Rope", "Planks", "Driftwood", "Palm trunks", "Empty bottles", "Doors",
      "Pool noodles", "Tyres", "Plastic drums", "Coconuts", "Crates", "Surfboards", "An old bathtub", "Pallets",
      "A wardrobe", "Lilos",
    ],
    wrong: ["A trampoline", "Bricks", "Anchors"],
  },
  {
    id: "sea-creature",
    asks: "A sea creature",
    answers: [
      "Shark", "Dolphin", "Whale", "Octopus", "Jellyfish", "Starfish", "Turtle", "Crab", "Seahorse", "Stingray",
      "Clownfish", "Squid", "Lobster", "Seal", "Eel", "Prawn", "Sea urchin", "Manta ray", "Dugong", "Sea cucumber",
      "Pufferfish", "Cuttlefish", "Blue-ringed octopus", "Nudibranch", "Leafy sea dragon", "Narwhal",
    ],
    wrong: ["Goldfish", "Koala", "Camel"],
  },
  {
    id: "boat",
    asks: "A kind of boat",
    answers: [
      "Canoe", "Kayak", "Yacht", "Raft", "Speedboat", "Ferry", "Sailboat", "Rowboat", "Dinghy", "Cruise ship",
      "Tinnie", "Pirate ship", "Submarine", "Catamaran", "Gondola", "Houseboat", "Tugboat", "Trawler",
      "Junk", "Outrigger", "Barge",
    ],
    wrong: ["Tractor", "Wheelbarrow", "Helicopter"],
  },
  {
    id: "camp-job",
    asks: "A job somebody has to do at camp",
    answers: [
      "Cooking", "Getting water", "Keeping the fire going", "Fishing", "Building the shelter", "Collecting firewood",
      "Washing up", "Keeping watch", "Finding food", "Cleaning", "Fixing the roof", "Making rope", "Climbing for coconuts",
      "Telling jokes", "Digging a toilet", "Keeping count of the days", "Waking everybody up", "Making a flag",
    ],
    wrong: ["Answering the doorbell", "Mowing the carpet", "Fixing the lift"],
  },
  {
    id: "sky",
    asks: "Something you might see in the sky from a beach",
    answers: [
      "Sun", "Clouds", "Seagulls", "Moon", "Stars", "Plane", "Rainbow", "Helicopter", "Kite", "Sunset", "Lightning",
      "Shooting star", "Pelican", "Drone", "Parachute", "Hot air balloon", "Satellite", "Eagle", "Southern Cross",
      "Fireworks", "Skywriting", "Blimp",
    ],
    wrong: ["Submarine", "Starfish", "Sandcastle"],
  },
  {
    id: "beach-sound",
    asks: "A sound you'd hear on a beach",
    answers: [
      "Waves", "Seagulls", "Wind", "Kids laughing", "Music", "Ice cream van", "Thunder", "A dog barking",
      "A whistle", "A boat engine", "Wind chimes", "Crunching sand", "A frisbee landing", "Rustling palms",
      "A cockatoo", "Somebody snoring", "A conch shell", "A ukulele",
    ],
    wrong: ["A snowplough", "A ski lift", "A polar bear"],
  },
  {
    id: "lost-luggage",
    asks: "Something you'd be upset to lose overboard",
    answers: [
      "Phone", "Wallet", "Sunglasses", "Keys", "Hat", "Shoes", "Camera", "Passport", "Watch", "Ring", "Bag",
      "Snacks", "Car keys", "Glasses", "Book", "Lucky charm", "Fishing rod", "Hairbrush", "Diary", "False teeth",
    ],
    wrong: ["Seaweed", "Sunburn", "Seasickness"],
  },
];

/** Seven a go. */
export const UNIQUE_COUNT = 7;

/** Twenty-five seconds a question, or fifteen with the twist. */
export function uniqueSeconds(twistId: string | undefined): number {
  return twistId === "A109-t2" ? 15 : 25;
}

/** The seven questions everybody in the season gets, in the same order, each list in the same mixed-up order. */
export function uniqueQuestions(seed: string): UniqueQuestion[] {
  return seededOrder(UNIQUE_QUESTIONS, `unique:${seed}`)
    .slice(0, UNIQUE_COUNT)
    .map((q) => ({ ...q, answers: seededOrder([...q.answers, ...q.wrong], `unique:${seed}:${q.id}`) }));
}

/** The first letter that counts, ignoring anything that isn't a letter. */
export const firstLetter = (answer: string) => answer.replace(/[^A-Za-z]/g, "").charAt(0).toUpperCase();

/**
 * With the same-letter twist, the letter your first answer starts with. Every answer
 * after it has to start with that letter too, unless the list has nothing that does,
 * when anything goes for that question.
 */
export function letterRule(picks: (string | null)[]): string | null {
  const first = picks.find((p): p is string => !!p);
  return first ? firstLetter(first) : null;
}

/** Whether this answer is allowed for this question, given what came before. */
export function pickAllowed(
  question: UniqueQuestion,
  answer: string,
  before: (string | null)[],
  twistId: string | undefined,
): boolean {
  if (!question.answers.includes(answer)) return false;
  if (twistId !== "A109-t1") return true;
  const letter = letterRule(before);
  if (!letter || !question.answers.some((a) => firstLetter(a) === letter)) return true;
  return firstLetter(answer) === letter;
}

/** What an answer scores, by how many other people picked the same one. */
export function uniquePoints(others: number): number {
  if (others <= 0) return 100;
  if (others === 1) return 50;
  if (others === 2) return 25;
  return 10;
}

/**
 * Everybody's points, question by question. `picks` is each player's seven, null where
 * the clock ran out. A wrong answer scores nothing. With the tribe twist, matching somebody in your own tribe scores
 * nothing at all.
 */
export function uniqueScores(
  questions: Pick<UniqueQuestion, "wrong">[],
  picks: Record<string, (string | null)[]>,
  tribeOf: Record<string, string | undefined>,
  twistId: string | undefined,
): Record<string, number[]> {
  const players = Object.keys(picks);
  return Object.fromEntries(
    players.map((id) => [
      id,
      picks[id].map((answer, q) => {
        if (!answer || questions[q].wrong.includes(answer)) return 0;
        const same = players.filter((other) => other !== id && picks[other][q] === answer);
        if (twistId === "A109-t3" && same.some((other) => tribeOf[other] !== undefined && tribeOf[other] === tribeOf[id])) {
          return 0;
        }
        return uniquePoints(same.length);
      }),
    ]),
  );
}

/**
 * What the pretend players pick in the try-it version: mostly the obvious answers near
 * the top of each list, now and then something further down, the way people do.
 */
export function pretendPicks(seed: string, names: string[]): Record<string, (string | null)[]> {
  // Ordered as written, obvious first, not as shown on the screen.
  const asked = uniqueQuestions(seed).map((u) => UNIQUE_QUESTIONS.find((q) => q.id === u.id)!);
  return Object.fromEntries(
    names.map((name) => {
      const rand = mulberry32(seedFrom(`unique-pretend:${seed}:${name}`));
      return [
        name,
        asked.map((q) => {
          const r = rand();
          const reach = r < 0.7 ? 4 : r < 0.92 ? 10 : q.answers.length;
          return q.answers[Math.floor(rand() * Math.min(reach, q.answers.length))];
        }),
      ];
    }),
  );
}
