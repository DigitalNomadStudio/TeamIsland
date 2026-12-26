/**
 * How to play, for somebody who has never seen the challenge: what it is, what to do
 * step by step, and how you win. The brief a player gets on the night is one or two
 * lines, which turned out not to be enough to start from cold.
 */
export interface HowTo {
  idea: string;
  steps: string[];
  win: string;
  /** How long to allow here, when that is nothing like how long it takes in a season. */
  time?: string;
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
      "One wrong tap ends that go. You get three goes, with new lights each time.",
    ],
    win: "Your best go counts, and the other two are forgotten. Get through more rounds than anybody else. A tie goes to the quicker player.",
    worthKnowing: "You can watch a round again before you finish it, as often as you like. Say if that makes it too easy.",
  },
  A63: {
    idea: "A timing game. A bar slides side to side and you stop it on a target.",
    steps: [
      "Tap \"Start the bar\". The bar slides across the screen and back.",
      "Tap \"Stop\" when it is over the gold mark.",
      "Tap \"Next round\". There are ten rounds. The mark gets narrower and the bar gets faster.",
      "That's one go. You get three goes, and the marks move each time.",
    ],
    win: "Your best go counts, and the other two are forgotten. Most points wins. Dead centre is 10, the edge of the mark is 5 and a miss is 0, so a perfect score is 100.",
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
    idea: "You get a question and a colour. Take a photo of something in that colour that answers the question.",
    steps: [
      "Try your camera first. There's no clock yet. If your phone asks, tap Allow.",
      "Read the question, like \"What can you wear?\"",
      "Tap \"Show me the colour\". Your ten minutes start.",
      "Say it's red. Find something red you can wear, like a red shirt, and take its photo in the app. A photo that's already on your phone can't be used.",
      "Happy with it? Send it in. If not, take it again while there's time left.",
      "Judge everybody else's on the photo wall, while they judge yours. If yours is turned down and you think they're wrong, take it to the bunker.",
    ],
    win: "The quickest photo wins, as long as the group says it fits. One they turn down doesn't count, unless the bunker says it does.",
    worthKnowing: "In a season the wall opens once everybody's time is up. Here it opens straight away, the other players are made up, and your photo stays on your phone.",
  },
  A42: {
    idea: "A follow game. Keep one finger on the screen and slide it onto each crab that pops up, before it gets away.",
    steps: [
      "Put a finger on the square. The clock starts, and the finger stays down.",
      "A crab pops up with a circle around it. Slide onto it before the circle closes, and it goes home.",
      "The next one is up straight away. They get faster and faster.",
      "Miss one, or lift your finger, and that go is over. You get three goes, with new crabs each time.",
    ],
    win: "Your longest go counts, and the longest wins.",
    worthKnowing:
      "I'd guess most people last thirty to forty seconds. Say if it gets too fast too soon, or not soon enough. In a season, after the first time, you would be ranked on how much you beat your own best.",
  },
  A09: {
    idea: "Everybody answers three questions about themselves, truthfully or not. Then everybody guesses who said what.",
    steps: [
      "Part one. Pick three questions out of a hundred. Once one is picked, nobody else can have it.",
      "Write a short answer to each. You have five minutes. Tell the truth, or lie.",
      "Part two. You see an answer with no name on it, and four players. Tap who you think said it.",
      "There are eight to guess. You're never asked about your own.",
    ],
    win: "Most right. A tie goes to the quicker player.",
    worthKnowing:
      "In a season the two parts would be on different days, so everybody has time to answer. Here the other players have already picked theirs, so some questions are gone.",
  },
  A71: {
    idea: "Everybody writes a caption for the same picture, then votes for the funniest without knowing who wrote it.",
    steps: [
      "Look at the picture and write your caption. Check the twist first, because it can limit you.",
      "Tap \"Send my caption\".",
      "Read everybody else's. No names are shown. Tap your favourite first, then your second and third.",
      "Tap \"Count the votes\" and find out who wrote what.",
    ],
    win: "Most points from the other players. A first is worth three, a second two and a third one.",
    worthKnowing:
      "The pretend players vote at random, so a good joke can still come last here. With twenty real players you would be picking from nineteen captions.",
  },
  A86: {
    idea: "A balancing game. Tip the phone to keep a marker inside a ring. This one only works on a phone.",
    steps: [
      "Hold your phone flat, screen facing up. One hand or two, unless the twist says.",
      "Tap \"I'm holding it flat\", and say yes if your phone asks about motion. You get three seconds to settle.",
      "The marker rolls the way the phone tips, and it wanders by itself too. Tip the phone gently the other way to bring it back.",
      "The ring slowly closes in. When the marker leaves it, that go is over.",
      "That's one go. You get three, and the marker wanders differently each time.",
    ],
    win: "Your best go counts, and the longest wins.",
    worthKnowing:
      "Putting the phone on a table doesn't help. The marker wanders off in about twenty seconds. In a season, after the first time, you would be ranked on how much you beat your own best.",
  },
  A59: {
    idea: "An hour of scheming before tribal council. Everybody secretly picks one person, and whoever gets picked the most is in trouble.",
    time: "An hour in a season. About 2 min here.",
    steps: [
      "It drops with no warning. The hour starts for everybody at once.",
      "Talk to people. Make deals, share names, tell lies.",
      "Tap the one person you want to target. You can change your mind until the hour is up, unless the twist says you can't.",
      "The app reads out how many people picked each player, fewest first. It never says who picked who.",
    ],
    win: "Nobody wins this one. Whoever is picked the most starts that night's tribal council with one vote already against them. If it's a tie, they each get one.",
    worthKnowing:
      "Here the hour goes by in a minute, and the pretend players message you. What you say back changes who they pick, and one of them is lying. In a season it's the real chats, with real people.",
  },
  A84: {
    idea: "A secret message. Every letter has been swapped for another, and you work out what it says, with as many hints as you need.",
    steps: [
      "Tap \"Show me the code\". The message is in code letters, with a gap above each one for the real letter.",
      "Have a think. The short words are the easiest. Three letters, and used a lot? It could be \"the\".",
      "Stuck? Tap \"Give me a hint\". It swaps a letter for you, or a whole word, everywhere it turns up.",
      "Still stuck? Tap again. The fourth hint shows you how the whole code works, and after that you get a word at a time.",
      "When you can read it, type it in and tap \"That's it\". A wrong guess doesn't cost you anything, unless the twist says so.",
    ],
    win: "Whoever uses the fewest hints. If it's a tie, the quicker one wins.",
    worthKnowing:
      "Every letter has moved the same number of places along the alphabet, so somebody good at this could get it from one hint. Say if that makes it too easy for them, and I can mix the letters up properly.",
  },
  A103: {
    idea: "A path puzzle. A campfire sits in the middle, and you turn the paths until the fire reaches every torch.",
    steps: [
      "Tap \"Show me the board\". The clock starts then.",
      "Tap a piece to turn it. It only turns one way, so keep tapping to bring it back round.",
      "Where two paths meet, the fire runs along them. A lit path turns orange.",
      "Join the paths up until all the torches are burning. It stops by itself when the last one lights.",
      "Stuck? Tap \"Give me a hint\". It turns one piece the right way and locks it there, and it adds 20 seconds to your time. Use as many as you like.",
      "Had enough? Tap \"Stop here\". You only get one go, so that's the end of it.",
    ],
    win: "The quickest to light every torch. Anybody who finishes is ahead of anybody who stops. If it's a tie, fewer taps wins.",
    worthKnowing:
      "Try the edges first, because no path can run off the board. In a season, a tribe playing as a side gets the same board. Once it's everybody for themselves, each player gets a different one the same size, so a picture of somebody's answer is no use. I've guessed the pretend players' times, so tell me how long you took.",
  },
  A105: {
    idea: "A tangle of ropes, all crossing over each other. You drag the knots apart until none of them cross.",
    steps: [
      "Tap \"Show me the ropes\". The clock starts then.",
      "Put your finger on a knot and drag it. Its ropes come with it.",
      "A crossed rope is thin and dashed. Once it's clear, it goes thick and gold.",
      "Keep going until every rope is gold. It stops by itself when you let go of the last knot.",
      "Stuck? Tap \"Give me a hint\". It moves a knot or two so that at least one more rope comes clear, and it adds 45 seconds to your time. Use as many as you like.",
      "Had enough? Tap \"Stop here\". You only get one go, so that's the end of it.",
    ],
    win: "The quickest to clear every rope. Anybody who finishes is ahead of anybody who stops. If it's a tie, fewer moves wins.",
    worthKnowing:
      "There's more than one way to undo it. A rope that runs right behind a knot counts as crossed, because it looks tied to it. I've guessed the pretend players' times, so tell me how long you took.",
  },
  A112: {
    time: "About 3 min",
    idea: "A rock pool full of eels. Let them out, one at a time, until it's empty.",
    steps: [
      "Tap \"Show me the pool\". The clock starts then.",
      "Tap an eel and it swims out the way its head is pointing.",
      "It can only get out if nothing is in front of it, all the way to the edge. If something is, that adds 10 seconds, and you'll see what's in the way.",
      "Let the free ones out first. That makes room for the ones stuck behind them.",
      "Stuck? Tap \"Give me a hint\". It lets one out for you and adds 20 seconds.",
      "Had enough? Tap \"Stop here\". You only get one go, so that's the end of it.",
    ],
    win: "The quickest to empty the pool. Anybody who finishes is ahead of anybody who stops. If it's a tie, fewer wrong taps wins.",
    worthKnowing: "You can't get stuck for good. There's always at least one eel that can go. I've guessed the pretend players' times, so tell me how long you took.",
  },
  A113: {
    time: "About 5 min",
    idea: "A beach in coloured patches, with one crab hiding under each. Work out where they are.",
    steps: [
      "Tap \"Show me the beach\". The clock starts then.",
      "Every patch has one crab. So does every row, and every column.",
      "Crabs never touch, not even at the corners.",
      "Tap a square once to cross it out. Tap it again to dig there.",
      "Find a crab and the app crosses out everywhere it rules out. Dig in the wrong place and it adds 20 seconds.",
      "Stuck? Tap \"Give me a hint\". It finds a crab for you and adds 45 seconds.",
      "Had enough? Tap \"Stop here\". You only get one go, so that's the end of it.",
    ],
    win: "The quickest to find every crab. Anybody who finishes is ahead of anybody who stops. If it's a tie, fewer wrong digs wins.",
    worthKnowing: "Start with the smallest patch, because it has the fewest places to hide. Every beach can be worked out, so you never have to guess. I've guessed the pretend players' times, so tell me how long you took.",
  },
  A106: {
    idea: "Join up the islands. You get three taps of practice before the clock starts.",
    steps: [
      "Tap between two islands to build a bridge. Tap again for a second one.",
      "Each number counts down the bridges that island still needs. Get them all to a tick.",
      "Bridges can't cross, and all the islands have to join up.",
    ],
    win: "Join them all up before anybody else does. A hint adds 20 seconds to your time.",
    worthKnowing: "I've guessed the pretend players' times, so tell me how long you took.",
  },
  A107: {
    time: "Runs all day. This try takes about 5 min",
    idea: "Bags are buried under the map. Find them all before the other tribe does.",
    steps: [
      "Dig a square and it turns gold. Now you can see where the nearest bag is. Nobody else can.",
      "Somebody else has to dig it. Type the way to it in the chat, counting from the gold square.",
      "Wherever they dig turns gold next, and they can see the one after that.",
    ],
    win: "First tribe to find every bag. If nobody does, the most bags wins.",
    worthKnowing: "Your tribe and the other tribe are pretend here, and some of yours don't know east from west. In a real season it runs for a full day.",
  },
  A111: {
    time: "Runs all day. This try takes about 5 min",
    idea: "Your tribe has a hidden phrase. Crack it, then spell it out in letters from real street signs.",
    steps: [
      "Work out the phrase from the clue. A wrong guess shuts your whole tribe out for five minutes.",
      "Pick a letter to find. Your tribe sorts out between you who goes after which one.",
      "Go to a street sign with your letter on it and take a photo. Street signs only.",
      "Zoom in and put the square around your letter. It drops into the phrase.",
      "Keep an eye on the other tribe's photos. If one looks wrong, challenge it and the host will check.",
      "Hand it in when you're ready. You can hand it in with letters missing, but it costs you.",
    ],
    win: "Best mark out of 100. Every letter found by its own player is the full 100. It costs you a little when somebody else has to find a letter, and more when one is missing. The first tribe to hand in gets 3 extra marks.",
    worthKnowing: "The camera checks how close you are to the street on the sign, so you have to be there. In this try the tribes are pretend, your photo and your location stay on your phone, and the street isn't checked yet. In a real season it runs for a full day.",
  },
  A108: {
    time: "About 2 min",
    idea: "The first thing in a season. There's a shell on the beach with your name on it, and your tribe is inside.",
    steps: [
      "Tap the sand to dig. Keep going until you find your shell.",
      "Somebody else's shell won't open for you.",
      "Crack yours open. A red or a blue bandana is your tribe. Keep it quiet until everybody has dug.",
    ],
    win: "Nobody wins this one. It sorts everybody into two tribes.",
    worthKnowing: "The other 19 players are pretend here. In a real season you'd have a day to dig, and both tribes would go up on everybody's phone at once.",
  },
  A109: {
    time: "About 4 min",
    idea: "Seven island questions. Pick the answer you think nobody else will.",
    steps: [
      "Tap \"Start\". The first question comes up and the clock starts: 25 seconds.",
      "Tap an answer from the list, then \"Lock in\". On a long list you can type to narrow it down.",
      "Run out of time and whatever you'd tapped still counts. Tapped nothing, and that question scores nothing.",
      "Do all seven, then send them in.",
    ],
    win: "Nobody else picked your answer: 100. One other person: 50. Two others: 25. More than that: 10. A wrong answer scores nothing, even if nobody else picked it. Most points over the seven wins.",
    worthKnowing: "The seven other players are pretend here, and they mostly go for the obvious answers. In a real season you'd find out at the deadline, when everybody's answers are read out at once.",
  },
  A110: {
    time: "About 7 min",
    idea: "Twenty picture puzzles. Find the rule, then tap the picture that fits.",
    steps: [
      "Look at the pictures at the top. Something changes from one to the next, and there's always a rule to it.",
      "Tap the picture in the gold box that fits, then \"Next\".",
      "Not sure? Have a guess. A wrong answer costs you nothing, and you can go back and change it.",
      "The first six are the easy ones. After that there are six pictures to choose from, and the rules get trickier.",
    ],
    win: "Most right out of twenty. If two people get the same number, the quicker one wins.",
    worthKnowing: "Everybody gets the same twenty, so it's fair. Here you're shown the answers at the end. In a real season you'd only see how many you got, so nobody can pass them on.",
  },
  A83: {
    idea: "A spotting game. Every shape in the grid is the same except one.",
    steps: [
      "Tap \"Show me the first one\".",
      "Find the shape that is turned or sized differently, and tap it.",
      "The next grid comes up, and it's harder.",
      "Your first wrong tap is forgiven. The second one ends your go. Some days the first one does.",
    ],
    win: "Get through more grids than anybody else. A tie goes to the quicker player.",
  },
  A85: {
    idea: "A word game. Sixteen letters, and you make the longest word you can.",
    steps: [
      "Tap letters in any order to build a word. Each letter can be used once.",
      "Tap \"Try it\" to see if it counts.",
      "Keep looking for as long as you like. The app keeps your longest.",
      "Send your best one in. That's your go.",
    ],
    win: "The longest word wins.",
  },
  A87: {
    idea: "You get a question about the players, and put everybody in order.",
    steps: [
      "Read the question.",
      "Drag the players into the order you think the whole group will choose. The arrows move them too.",
      "Lock it in.",
      "Everybody's lists are put together to make the group's order.",
    ],
    win: "Be the closest to the group's order. Every place you are out counts against you.",
    worthKnowing: "Here the pretend players put their lists in at random, so there's nothing to read. It needs people who know each other.",
  },
  A02: {
    idea: "A memory game. The tiles are face down, and you find the pairs.",
    steps: [
      "Tap two tiles to turn them over. The clock starts on your first one.",
      "If they match, they stay up. If they don't, they turn back over.",
      "Keep going until every pair is found.",
    ],
    win: "The quickest wins. Every pair that doesn't match adds time, so remembering beats guessing.",
  },
  A15: {
    idea: "A quiz about how the island works. Every question is true or not true.",
    steps: [
      "Read the line.",
      "Tap \"True\" or \"Not true\".",
      "Get it right and the next one comes up. One wrong answer and your run is over.",
    ],
    win: "The longest run wins. A tie goes to the quicker player.",
  },
  A08: {
    idea: "The plan is to watch a recap of the week, then answer questions about it.",
    steps: [
      "Read the line.",
      "Tap \"True\" or \"Not true\".",
      "One wrong answer and your run is over.",
    ],
    win: "The longest run wins. A tie goes to the quicker player.",
    worthKnowing: "There's no recap to watch yet, so for now it plays the same as True or Not.",
  },
  A64: {
    idea: "A test of how quick you are. The screen changes and you tap.",
    steps: [
      "Tap when you're ready.",
      "Wait for the screen to turn gold and say \"Now!\"",
      "Tap as fast as you can. There are five rounds.",
      "Tap too early and that round counts as two seconds.",
    ],
    win: "Your slowest round is the one that counts. The quickest of those wins.",
  },
  A82: {
    idea: "Everybody picks a number from 0 to 100. The number to hit comes from what everybody picks.",
    steps: [
      "Think about what everybody else will pick.",
      "Slide to your number, or use the plus and minus.",
      "Tap \"Lock it in\". You get one pick.",
    ],
    win: "The app takes the average of all the numbers. Whoever is closest to two thirds of it wins.",
    worthKnowing: "Say the average is 60. Two thirds of that is 40, so 40 is the number to hit.",
  },
};
