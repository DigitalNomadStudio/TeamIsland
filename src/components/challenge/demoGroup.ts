import type { SaidAnswer } from "@/modules/challenge-engine";

/**
 * Who the pretend players are, what they have answered and what they would write, so the
 * challenges that are about the group can be tried by one person. A real season uses
 * the real people's words.
 */
const GROUP: Record<string, { about: string; said: [questionId: string, said: string][] }> = {
  Mia: {
    about: "Grew up in Darwin. Bakes bread all night, sleeps all day.",
    said: [
      ["confessions-5", "Seen snow"],
      ["growing-up-4", "Mangoes after the rain"],
      ["habits-1", "About three in the afternoon"],
    ],
  },
  Jonno: {
    about: "Drives a truck, sings in it, and loses everything.",
    said: [
      ["adventures-1", "A car park. For an hour."],
      ["confessions-7", "Power ballads, very loudly"],
      ["adventures-2", "Perth to Sydney, with one tape"],
    ],
  },
  Priya: {
    about: "Teaches science. Very organised. A bit of a show-off.",
    said: [
      ["show-off-1", "Riding a unicycle"],
      ["at-home-1", "Jars. All labelled."],
      ["growing-up-2", "First with my hand up"],
    ],
  },
  Tane: {
    about: "A farm boy with a twin brother. Soft as butter.",
    said: [
      ["confessions-6", "Ads with dogs in them"],
      ["growing-up-3", "Milking before breakfast"],
      ["oops-9", "Somebody who looks exactly like me"],
    ],
  },
  Dek: {
    about: "Never stops talking. Drinks tea by the bucket. Loves the garden.",
    said: [
      ["food-4", "Coffee"],
      ["at-home-2", "All nine of my pot plants"],
      ["habits-2", "Chatting"],
    ],
  },
  Rosa: {
    about: "Twenty years in the local theatre. Does nothing quietly.",
    said: [
      ["adventures-10", "My elbow was in a film"],
      ["confessions-1", "Whisper"],
      ["show-off-6", "All the parts, and the songs"],
    ],
  },
  Yusuf: {
    about: "Very neat. Very polite. Very unlucky with furniture.",
    said: [
      ["oops-1", "Same toe, same table, twice"],
      ["food-3", "Pizza, with a knife and fork"],
      ["at-home-7", "Ironing my socks"],
    ],
  },
};

export const DEMO_ANSWERS: SaidAnswer[] = Object.entries(GROUP).flatMap(([playerId, { said }]) =>
  said.map(([questionId, words]) => ({ playerId, questionId, said: words })),
);

export const DEMO_ABOUT: Record<string, string> = Object.fromEntries(
  Object.entries(GROUP).map(([name, { about }]) => [name, about]),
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
