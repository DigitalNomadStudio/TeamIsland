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
    idea: "A photo hunt. You get a clue and a surprise colour, and ten minutes to photograph something that fits both.",
    steps: [
      "Read the clue in the gold box, like \"Something you can wear\".",
      "Tap \"Show me the colour\". The clock starts as soon as you see it.",
      "Find it. Something you can wear, and the colour is red? Go to the wardrobe for a red shirt. Something you can eat? A red apple.",
      "Tap \"Open the camera\", say yes if your phone asks, and take the photo before the clock runs out.",
      "Tick off what your photo shows, then send it in.",
      "Judge everybody else's on the photo wall, while they judge yours.",
      "If the group turns yours down and you think they are wrong, take it to the bunker.",
    ],
    win: "Tick off everything on the list. If several people do, the quickest wins. A photo the group turns down doesn't count, unless the bunker says it does.",
    worthKnowing: "In a season the wall opens once everybody's time is up. Here it opens straight away, the other players are made up, and your photo stays on your phone.",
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
