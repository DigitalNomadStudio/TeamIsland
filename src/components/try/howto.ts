/**
 * How to play, for somebody who has never seen the challenge: what it is, what to do
 * step by step, and how you win. The brief a player gets on the night is one or two
 * lines, which turned out not to be enough to start from cold.
 */
export interface HowTo {
  idea: string;
  steps: string[];
  win: string;
  /** Anything that isn't finished or would puzzle somebody trying it alone. */
  worthKnowing?: string;
}

export const HOW_TO: Record<string, HowTo> = {
  A01: {
    idea: "A memory game. Symbols light up one after another and you repeat the order.",
    steps: [
      "Tap \"Show me the sequence\". Three of the six symbols light up, one at a time.",
      "When they stop, tap the same symbols in the same order.",
      "Get it right and the next round has one more to remember. Tap \"Show me the sequence\" again for each round.",
      "One wrong tap ends your go.",
    ],
    win: "Get through more rounds than anybody else. A tie goes to the quicker player.",
    worthKnowing: "You can watch a round again before you finish it, as often as you like. Say if that makes it too easy.",
  },
  A63: {
    idea: "A timing game. A bar slides side to side and you stop it on a target.",
    steps: [
      "Tap \"Start the bar\". The bar slides across the screen and back.",
      "Tap \"Stop\" when it is over the gold mark.",
      "Tap \"Next round\". There are ten rounds. The mark gets narrower and the bar gets faster.",
    ],
    win: "Most points. Dead centre is 10, the edge of the mark is 5 and a miss is 0, so a perfect score is 100.",
  },
  A81: {
    idea: "A guessing game. The host has a secret number from 1 to 100.",
    steps: [
      "Slide to the number you want to guess.",
      "Tap \"Lock it in\". You get one guess.",
      "Send it in to see how far off everybody was.",
    ],
    win: "Be the closest without going over. Go even one over and you are out of it, so a high guess is a risk.",
    worthKnowing:
      "In a real season the number would be about the season, like how many entries came in last week, so you could work it out. Here there is no clue, so it is a pure guess.",
  },
  A37: {
    idea: "A photo hunt. Find something red, quickly, and photograph it.",
    steps: [
      "Read the twist in the gold box. It has to be in your photo too.",
      "Find something red near you, then tap \"Open the camera\" and say yes if your phone asks.",
      "Take the photo. The time and your name are printed on it.",
      "Tick off what your photo shows, then send it in.",
    ],
    win: "Tick off everything on the list. If several people do, the quickest wins. The others can dispute a photo that cheats.",
    worthKnowing: "There is no ten-minute clock on the screen yet. The photo stays on your phone while you are trying it out.",
  },
  A42: {
    idea: "A test of staying power. Hold your finger on the screen longer than everybody else.",
    steps: [
      "Press and hold the big box with the clock in it.",
      "Keep your finger there. Underneath, you can watch the others drop out.",
      "Lift your finger or leave the app and your go is over.",
    ],
    win: "Hold on the longest.",
    worthKnowing:
      "The pretend players all give up within about four minutes. A real group could go for twenty or more. The twist is on trust, because the app can't check it.",
  },
};
