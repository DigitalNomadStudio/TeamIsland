import type { PeerFact } from "@/modules/challenge-engine";

/**
 * What the pretend players have said about themselves and what they would write, so the
 * challenges that are about the group can be tried by one person. A real season uses
 * the real people's words.
 */
const SAID: Record<string, [said: string, asks: string][]> = {
  Mia: [
    ["I have never seen snow.", "Who has never seen snow?"],
    ["I can't stand coriander.", "Who can't stand coriander?"],
  ],
  Jonno: [
    ["I once got lost in a car park for an hour.", "Who got lost in a car park for an hour?"],
    ["I still have my school hat.", "Who still has their school hat?"],
  ],
  Priya: [
    ["I can ride a unicycle.", "Who can ride a unicycle?"],
    ["I set four alarms every morning.", "Who sets four alarms every morning?"],
  ],
  Tane: [
    ["I have a twin.", "Who has a twin?"],
    ["I cry at ads with dogs in them.", "Who cries at ads with dogs in them?"],
  ],
  Dek: [
    ["I have never had a cup of coffee.", "Who has never had a cup of coffee?"],
    ["I name all my pot plants.", "Who names all their pot plants?"],
  ],
  Rosa: [
    ["I was an extra in a film.", "Who was an extra in a film?"],
    ["I can't whistle.", "Who can't whistle?"],
  ],
  Yusuf: [
    ["I have broken the same toe twice.", "Who has broken the same toe twice?"],
    ["I eat pizza with a knife and fork.", "Who eats pizza with a knife and fork?"],
  ],
};

export const DEMO_FACTS: PeerFact[] = Object.entries(SAID).flatMap(([playerId, lines]) =>
  lines.map(([said, asks]) => ({ playerId, said, asks })),
);

export const CAPTION_SCENES = ["crab", "pelican", "coconut"] as const;
export type CaptionScene = (typeof CAPTION_SCENES)[number];

/** Seven each, in the order of the pretend players. */
export const DEMO_CAPTIONS: Record<CaptionScene, string[]> = {
  crab: [
    "I said medium rare.",
    "Day one. Already in charge.",
    "Dinner is served. Sideways.",
    "Nobody touch my marshmallow.",
    "The chef is in a mood.",
    "Trust me, I have immunity.",
    "Camp cook. No refunds.",
  ],
  pelican: [
    "You're on mute, Gary.",
    "Fish by close of business.",
    "Working from dome.",
    "This could have been an email.",
    "Big mouth. Bigger inbox.",
    "Out of office. Still here.",
    "Let me just bill you.",
  ],
  coconut: [
    "Living my best half.",
    "Voted off. Never better.",
    "Nobody tell the others.",
    "Out of my shell at last.",
    "Five stars. Would drift again.",
    "He went a bit nuts.",
    "Exile Island looks all right.",
  ],
};
