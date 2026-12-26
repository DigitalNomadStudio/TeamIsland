/**
 * The challenges themselves, as data.
 *
 * The seed set from [the engine proposal](../../../docs/challenges/engine-proposal.md):
 * one per scoring mode, one per piece of plumbing, and together a season that
 * works. Written out from the catalogue sweeps in `docs/challenges/`.
 *
 * Reference data, not a season's copy of one — nothing here knows about a game.
 * `ChallengeInstance` is the per-season thing.
 */
import { FIRE_LEVELS } from "./fire";
import { FAR_HOURS } from "./far";
import { JUNIOR_APPROVED } from "./junior";
import { levelsIn } from "./levels";
import { CRAB_LEVELS } from "./crabs";
import { EEL_LEVELS } from "./eels";
import { ROPE_LEVELS } from "./ropes";
import { TREASURE_HOURS } from "./treasure";
import type { Challenge } from "./types";

/**
 * Not a pack the organiser ticks. It is the pack-agnostic pool, always in
 * scope, and it is the important part of the picker: the catalogue found 55
 * pack-agnostic archetypes against 8 for Sporting Club, and a game that can
 * only draw on its ticked packs runs dry by week three.
 */
export const CORE_PACK_ID = "core";

/** A09. The social heart, and it needs nothing but the roster. */
const whoSaidWhat: Challenge = {
  id: "A09",
  packIds: [CORE_PACK_ID],
  familyId: "knowing-the-others",
  name: "Who Said What",
  type: "social",
  kinds: ["immunity", "quick-fire"],
  format: "peer-quiz",
  scoring: "mostCorrect",
  normalise: "raw",
  judging: "auto",
  result: "answers",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 8 },
  players: { min: 8 },
  units: ["week", "night"],
  seasonAware: true,
  twists: [
    { id: "A09-t1", kind: "rule", text: "No conferring. The chat is watched." },
    { id: "A09-t2", kind: "rule", text: "One of your three answers has to be a lie." },
  ],
  copy: {
    drop: "Three questions. Nobody said you had to tell the truth.",
    brief:
      "Pick three questions and answer them, honestly or not. Then everybody's answers come back with no names on them, and you say who said what.",
    proof: "The app keeps the score.",
    recap: "Some of you know each other well. Some of you lie well.",
  },
};

/** A01. The pure quick-fire: three minutes, no equipment, works at the bus stop. */
const lightsInOrder: Challenge = {
  id: "A01",
  packIds: [CORE_PACK_ID],
  familyId: "sequence-memory",
  name: "Lights in Order",
  type: "brain",
  kinds: ["quick-fire", "immunity", "return-duel"],
  format: "sequence-memory",
  scoring: "progress",
  normalise: "raw",
  judging: "auto",
  result: "progress",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "best-of-three",
  minutes: { typical: 3 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A01-t1", kind: "rule", text: "The symbols are in a different order to last time." },
    { id: "A01-t2", kind: "rule", text: "One wrong tap and your go is over." },
  ],
  copy: {
    drop: "Watch the lights. Tap them back.",
    brief:
      "A sequence of island symbols lights up. Tap them back in the order they came. One longer every round until you miss. Three goes, and your best one counts.",
    proof: "The app keeps the score.",
    recap: "The sequence got long. Most of you did not.",
  },
};

/**
 * A02. Not one of the proposal's six, added because they leave `fastest`
 * unexercised: the proposal lists A01 against that mode, but A01's own entry
 * in the catalogue scores on the round reached, which is `progress`. This is
 * the obvious timed challenge and it costs nothing to seed with.
 */
const pairsInTheSand: Challenge = {
  id: "A02",
  packIds: [CORE_PACK_ID],
  familyId: "pairs",
  name: "Pairs in the Sand",
  type: "brain",
  kinds: ["quick-fire", "return-duel"],
  format: "pairs",
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "time",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 4 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A02-t1", kind: "rule", text: "The board is bigger than last time." },
    { id: "A02-t2", kind: "rule", text: "Every flip counts, so no sweeping the board." },
  ],
  copy: {
    drop: "Face-down tiles. Find the pairs.",
    brief:
      "Flip two tiles at a time and clear the board. Quickest wins, and every wasted flip costs you.",
    proof: "The app keeps the time.",
    recap: "Some of you remembered. Some of you flipped the same tile four times.",
  },
};

/**
 * A42. Les's design, 17 December 2026, in place of Hold the Rope, which was won by
 * whoever could be bothered leaving a finger on a screen for two hours. The finger
 * still stays down. Now it has somewhere to be.
 *
 * It carries the PRD's fairness rule: after the first time, you are ranked on how much
 * you beat your own best, so the same quick hand doesn't win every week.
 */
const chaseTheCrab: Challenge = {
  id: "A42",
  packIds: [CORE_PACK_ID],
  familyId: "chase",
  name: "Chase the Crab",
  type: "skill",
  kinds: ["immunity"],
  format: "hold",
  scoring: "longest",
  normalise: "personal-best",
  judging: "auto",
  result: "duration",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "best-of-three",
  minutes: { typical: 3 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A42-t1", kind: "rule", text: "Thumbs only. No fingers." },
    { id: "A42-t2", kind: "rule", text: "Your other hand stays behind your back." },
  ],
  copy: {
    drop: "Crabs, all over the camp. One finger to see them off, and you can't lift it.",
    brief:
      "Hold a finger on the sand. A crab pops up, you slide onto it, and it goes home. They get faster and faster. Miss one or lift your finger and that go is over. Three goes, and your longest one counts.",
    proof: "The app keeps the time.",
    recap: "The crabs won in the end. They always do.",
  },
  safetyNote: "Put the phone down on something flat. It's easier, and you won't drop it.",
};

/**
 * A37. The whole media pipeline in one small challenge: camera, stamp, twist
 * check, VAR and the consent filter.
 *
 * Note it is **not** in core, which the proposal says it is. Core is
 * deliberately camera-free — a season built from core alone needs no stamping,
 * no storage and no consent — so this one sits in the packs the catalogue puts
 * it in, and a game that ticks neither never sees it.
 */
const tenMinutesSomethingRed: Challenge = {
  id: "A37",
  packIds: ["around-town", "rainy-day", "workplace"],
  familyId: "photo-brief",
  name: "Ten Minutes, One Colour",
  type: "scavenger",
  kinds: ["quick-fire"],
  format: "photo-brief",
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "media",
  media: "photo",
  needsLocation: false,
  scope: "individual",
  attempts: "best-of-many",
  minutes: { typical: 10 },
  players: { min: 1 },
  units: ["week", "night"],
  twistName: "The question",
  twists: [
    { id: "A37-t1", kind: "media", text: "What can you wear?", check: "something you can wear" },
    { id: "A37-t2", kind: "media", text: "What can you eat?", check: "something you can eat" },
    { id: "A37-t3", kind: "media", text: "What can you drink from?", check: "something you can drink from" },
    { id: "A37-t4", kind: "media", text: "What has words on it?", check: "something with words on it" },
    { id: "A37-t5", kind: "media", text: "What fits in your hand?", check: "something that fits in a hand" },
  ],
  copy: {
    drop: "One question, one colour, ten minutes.",
    brief:
      "You get a question and a colour. Take a photo of something in that colour that answers the question. You have ten minutes.",
    proof: "One photo, taken in the app. It has to answer the question and be the right colour.",
    recap: "Ten minutes was plenty for some of you.",
  },
  safetyNote: "Nowhere you would not normally go, and do not hurry near a road.",
};

/**
 * A71. The only peer-voted challenge that needs no camera, so the vote
 * plumbing can be proved before the media plumbing.
 */
const bestCaption: Challenge = {
  id: "A71",
  packIds: [CORE_PACK_ID],
  familyId: "caption",
  name: "Best Caption",
  type: "creative",
  kinds: ["quick-fire", "immunity"],
  format: "caption",
  scoring: "peerVote",
  normalise: "raw",
  judging: "peer-vote",
  result: "text",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 5 },
  players: { min: 6 },
  units: ["week", "night"],
  twists: [
    { id: "A71-t1", kind: "rule", text: "Six words at most." },
    { id: "A71-t2", kind: "rule", text: "No naming another player." },
  ],
  copy: {
    drop: "One picture. Your best line.",
    brief:
      "Write a caption for the picture. Then pick your three favourites from everybody else's, without knowing who wrote what.",
    proof: "Your caption, and your three favourites.",
    recap: "The island has ranked you, blind, so nobody can claim a favour.",
  },
};

/**
 * A59. An hour of politics on council day. Les's design, 17 December 2026, in place of
 * three shots at everybody's plates, which nobody could follow. One pick and not a
 * ranked three, because one name is what makes people agree on something.
 *
 * It fills no planned slot, so `kinds` is empty: there is nobody to make immune at the
 * end of it, only somebody worse off. It wants a slot of its own on council day.
 */
const whosTheTarget: Challenge = {
  id: "A59",
  packIds: [CORE_PACK_ID],
  familyId: "target",
  name: "Who's the Target?",
  type: "social",
  kinds: [],
  format: "allocation",
  scoring: "peerVote",
  normalise: "raw",
  judging: "auto",
  result: "allocation",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 60 },
  players: { min: 6 },
  units: ["week"],
  twists: [
    { id: "A59-t2", kind: "rule", text: "You can only change your mind once." },
    { id: "A59-t1", kind: "rule", text: "Private messages only. The tribe chat is shut for the hour." },
  ],
  copy: {
    drop: "Somebody is about to have a target on their head. You have an hour to make sure it isn't you.",
    brief:
      "Talk to anybody you like, then pick one person to target. Whoever gets picked the most starts tonight's tribal council with one vote already against them.",
    proof: "Nothing to prove. The app counts the picks, and never says who picked who.",
    recap: "Somebody's been talking about somebody. There are a few hours left until council. Use them.",
  },
};

/**
 * The six below close the seed set's one real gap. The draw found it: of the
 * seven above, only Lights in Order and Pairs in the Sand can legally fill a
 * quick-fire, against seven quick-fire slots in an eight-week season. All six
 * are "as-is" keepers in the catalogue, all core, all scored by the app, and
 * none needs anything but the phone.
 */

/** A08. Rewards paying attention to the game itself. */
const watchAndAnswer: Challenge = {
  id: "A08",
  packIds: [CORE_PACK_ID],
  familyId: "season-recall",
  name: "Watch and Answer",
  type: "brain",
  kinds: ["quick-fire"],
  format: "quiz",
  scoring: "mostCorrect",
  normalise: "raw",
  judging: "auto",
  result: "answers",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 4 },
  players: { min: 1 },
  units: ["week", "night"],
  seasonAware: true,
  twists: [
    { id: "A08-t1", kind: "rule", text: "One watch of the recap. No going back." },
    { id: "A08-t2", kind: "rule", text: "A wrong answer costs you as much as a blank." },
  ],
  copy: {
    drop: "The host has been talking. Were you listening?",
    brief:
      "Watch the recap of the last period, then answer questions on what was in it. You cannot scroll back.",
    proof: "The app keeps the score.",
    recap: "Turns out some of you watch these properly.",
  },
};

/** A15. One wrong answer ends the run, which is what makes three minutes tense. */
const trueOrNot: Challenge = {
  id: "A15",
  packIds: [CORE_PACK_ID],
  familyId: "lore-quiz",
  name: "True or Not",
  type: "brain",
  kinds: ["quick-fire"],
  format: "quiz",
  scoring: "progress",
  normalise: "raw",
  judging: "auto",
  result: "progress",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 3 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A15-t1", kind: "rule", text: "Four seconds a question, and the clock does not stop." },
    { id: "A15-t2", kind: "rule", text: "One wrong answer ends your run on the spot." },
  ],
  copy: {
    drop: "True or not. Keep going until you are wrong.",
    brief:
      "Rapid true-or-false on the island's own story. Your run ends the moment you get one wrong, so the long run is the brave one.",
    proof: "The app keeps the score.",
    recap: "Some of you went a long way. Some of you went two questions.",
  },
};

/** A63. Precision rather than speed, and the target narrows every round. */
const stopOnTheMark: Challenge = {
  id: "A63",
  packIds: [CORE_PACK_ID],
  familyId: "reaction",
  name: "Stop on the Mark",
  type: "skill",
  kinds: ["quick-fire", "return-duel"],
  format: "reaction",
  scoring: "highest",
  normalise: "raw",
  judging: "auto",
  result: "score",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "best-of-three",
  minutes: { typical: 3 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A63-t1", kind: "rule", text: "The bar runs the other way." },
    { id: "A63-t2", kind: "rule", text: "The target starts narrow and gets narrower." },
  ],
  copy: {
    drop: "A bar, a mark, and ten chances to hit it.",
    brief:
      "A bar sweeps across the screen. Tap to stop it on the mark. Ten rounds, and the mark narrows every time. Three goes, and your best one counts.",
    proof: "The app keeps the score.",
    recap: "Ten rounds, and the mark got cruel.",
  },
};

/**
 * A64. The slowest round is the one that counts, so there is no hiding a flub
 * behind four good ones.
 */
const beatTheLight: Challenge = {
  id: "A64",
  packIds: [CORE_PACK_ID],
  familyId: "reaction",
  name: "Beat the Light",
  type: "skill",
  kinds: ["quick-fire"],
  format: "reaction",
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "time",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 2 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A64-t1", kind: "rule", text: "A false start puts that round at the back of the queue." },
    { id: "A64-t2", kind: "rule", text: "The wait before the change is longer than you think." },
  ],
  copy: {
    drop: "Watch the screen. Tap the instant it changes.",
    brief:
      "Five rounds. Tap the moment the screen changes. Your slowest round is the one that counts, so there is nowhere to hide a bad one.",
    proof: "The app keeps the time.",
    recap: "Five rounds, and one of them let you down.",
  },
};

/**
 * A81. One number, and the host's hidden one is about the season itself.
 *
 * Put aside, not dropped. Les's call, 17 December 2026: you pick a number and that is
 * all that happens. It needs something to do, like being told higher or lower.
 */
const closestWithoutGoingOver: Challenge = {
  id: "A81",
  setAside: true,
  packIds: [CORE_PACK_ID],
  familyId: "hidden-number",
  name: "Closest Without Going Over",
  type: "social",
  kinds: ["quick-fire"],
  format: "guess-number",
  scoring: "closest",
  normalise: "raw",
  judging: "auto",
  result: "number",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 1 },
  players: { min: 1 },
  units: ["week", "night"],
  seasonAware: true,
  twists: [
    { id: "A81-t1", kind: "rule", text: "Go over and you are out of it entirely." },
    { id: "A81-t2", kind: "rule", text: "Nobody can pick a number somebody else already has." },
  ],
  copy: {
    drop: "One number. Closest without going over.",
    brief:
      "The host has a number in mind, and it is about this season. Closest guess without going over takes it, so going high is the risk.",
    proof: "Your number, locked in.",
    recap: "One of you was close. One of you was not in the right postcode.",
  },
};

/**
 * A59's quieter cousin, and pure social reasoning: the right answer depends
 * entirely on what everybody else picks, so there is no studying for it.
 */
const splitTheDifference: Challenge = {
  id: "A82",
  packIds: [CORE_PACK_ID],
  familyId: "crowd-number",
  name: "Split the Difference",
  type: "social",
  kinds: ["quick-fire"],
  format: "group-guess",
  scoring: "closest",
  normalise: "raw",
  judging: "auto",
  result: "number",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 2 },
  players: { min: 6 },
  units: ["week", "night"],
  twists: [
    { id: "A82-t1", kind: "rule", text: "Half the average this time, not two thirds." },
    { id: "A82-t2", kind: "rule", text: "Nobody may pick a round number." },
  ],
  copy: {
    drop: "Pick a number. The answer depends on everyone else.",
    brief:
      "Everybody picks a number from nought to a hundred. Whoever lands closest to two thirds of the average takes it. There is no right answer until everybody has answered.",
    proof: "Your number, locked in.",
    recap: "Everybody outsmarted everybody. Here is where it landed.",
  },
};

/**
 * The seed catalogue: eighteen challenges covering nine of the twelve scoring
 * modes. `headToHead`, `judged` and `bid` are not seeded yet — they belong to
 * the bracket shapes, the organiser's judging queue and the auction.
 *
 * Nine of the eighteen can take an immunity slot, against seven slots in an
 * eight-week season.
 */
/**
 * The five below close the second gap the draw found. Of the thirteen above,
 * only five can legally take an immunity slot — Who Said What, Lights in
 * Order, what A42 used to be, Best Caption and what A59 used to be — against seven
 * immunity slots in an eight-week season. Five families for seven weeks is
 * what left the season repeating itself.
 *
 * Each one is a family and a format nobody else uses, because the draw's
 * cooldown runs on the family: a sixth quiz would not buy a single week of
 * spread. All five are core, camera-free, scored by the app and need nothing
 * but the phone, so a season built from core alone still never has to stamp,
 * store or ask consent for a photo.
 *
 * Between them they also seed `survival`, the first of the four scoring modes
 * the catalogue had no challenge for.
 *
 * **On the numbering.** These are A83 to A87, past the end of the sweeps'
 * eighty-two, and that is deliberate. The README had five sweep ids pencilled
 * in for this job — A04, A07, A16, A43, A78 — but the sweeps themselves are
 * not in this repository, so there was no way to check what those five
 * actually are beyond a one-line name. Writing different challenges under
 * their ids would have made a collision that only showed up on the day
 * somebody imported the real ones. The five sweep ids stay unwritten and
 * still want writing; these five fill the same gap under ids nothing else
 * claims.
 */

/**
 * A83. Visual, not knowledge — a scan-and-spot that an eight-year-old and a
 * professor are equally good at, which is the point of having it in a pool
 * otherwise heavy on knowing things.
 *
 * Scored on the round you went out in, so it ends with a handful of people
 * still in and everybody watching. The only challenge in the catalogue where
 * a wrong answer ends your go rather than costing you points.
 */
const oddOneOut: Challenge = {
  id: "A83",
  packIds: [CORE_PACK_ID],
  familyId: "elimination-rounds",
  name: "Odd One Out",
  type: "skill",
  kinds: ["immunity"],
  format: "spot-the-one",
  scoring: "survival",
  normalise: "raw",
  judging: "auto",
  result: "progress",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 12, cap: 25 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A83-t1", kind: "rule", text: "No pinching to zoom in." },
    { id: "A83-t2", kind: "rule", text: "One wrong answer and you are out, with no second go." },
  ],
  copy: {
    drop: "One of them is not like the others. Keep going until you are wrong.",
    brief:
      "A grid of shapes, and one is different. Tap it and the next grid is harder. Get one wrong and your go is over — you are ranked on how far you got.",
    proof: "The app keeps the round you went out in.",
    recap: "It got silly around round nine.",
  },
};

/**
 * A84. The long think, and the only immunity in the pool that rewards sitting
 * down with a pen. Deliberately twenty minutes rather than five: a season of
 * nothing but quick reactions has no room for the player who is slow and
 * right.
 */
const breakTheCode: Challenge = {
  id: "A84",
  packIds: [CORE_PACK_ID],
  familyId: "cipher",
  name: "Break the Code",
  type: "brain",
  kinds: ["immunity"],
  format: "cipher",
  scoring: "fewest",
  normalise: "raw",
  judging: "auto",
  result: "number",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 10 },
  players: { min: 1 },
  units: ["week"],
  twists: [
    { id: "A84-t1", kind: "rule", text: "No writing anything down." },
    { id: "A84-t2", kind: "rule", text: "Every wrong guess counts as a hint." },
  ],
  copy: {
    drop: "A line of nonsense. It says something, if you can work out what.",
    brief:
      "One sentence, with every letter swapped for another one. Work out what it says and type it in. Stuck? Ask for a hint, as often as you like. Whoever uses the fewest hints wins.",
    proof: "The app counts your hints. If two of you use the same number, the quicker one wins.",
    recap: "Some of you hardly needed me. Some of you wore that button out.",
  },
};

/**
 * A103. Les's call, 19 December 2026: something harder than the quick ones, on the phone,
 * without sending anybody out of the app. One sentence to explain and a few minutes to do.
 * One go, because the second one would only measure practice. No twist and one size of
 * board, so it is dealt once a season and no more.
 */
const carryTheFire: Challenge = {
  id: "A103",
  packIds: [CORE_PACK_ID],
  familyId: "paths",
  name: "Carry the Fire",
  type: "brain",
  kinds: ["immunity", "return-duel"],
  format: "fire-paths",
  levels: levelsIn(FIRE_LEVELS),
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "time",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 4 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  copy: {
    drop: "One campfire, and a lot of torches that aren't lit. Fix that.",
    brief:
      "The paths are all turned the wrong way. Tap a piece to turn it, and join them up until the fire reaches every torch. Stuck? A hint turns one piece for you and adds 20 seconds. Quickest wins.",
    proof: "The app keeps the time.",
    recap: "Some of you lit up the island. Some of you went round in circles.",
  },
};

/**
 * A105. The second of the harder ones. Les's call, 19 December 2026. Dragging and not
 * tapping, so it isn't Carry the Fire over again. The same terms: one go, one size
 * at each level, no twist, hints that cost time, and once a season.
 */
const untangleTheRopes: Challenge = {
  id: "A105",
  packIds: [CORE_PACK_ID],
  familyId: "tangle",
  name: "Untangle the Ropes",
  type: "brain",
  kinds: ["immunity", "return-duel"],
  format: "rope-tangle",
  levels: levelsIn(ROPE_LEVELS),
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "time",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 4 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  copy: {
    drop: "Somebody has been at the ropes. Guess who's fixing them.",
    brief:
      "Drag the knots around until no ropes cross. Stuck? A hint clears at least one more rope and adds 45 seconds. Quickest wins.",
    proof: "The app keeps the time.",
    recap: "Some of you had those ropes sorted in no time. Some of you made it worse.",
  },
};

/**
 * A106. The third of the harder ones. Les's call, 19 December 2026. The one to think about,
 * where the ropes are the one to drag about. The same terms as the other two.
 *
 * Put aside on 20 December 2026. Les played it twice, the second time with practice taps and
 * numbers that count down, and still couldn't tell what it wanted.
 */
const buildTheBridges: Challenge = {
  id: "A106",
  setAside: true,
  packIds: [CORE_PACK_ID],
  familyId: "bridges",
  name: "Build the Bridges",
  type: "brain",
  kinds: ["immunity", "return-duel"],
  format: "island-bridges",
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "time",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 4 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  copy: {
    drop: "Twenty islands and not one bridge. Somebody should do something about that.",
    brief:
      "Tap between two islands to build a bridge, and tap again for two. Get every number down to a tick, and join all the islands up. Bridges can't cross. Quickest wins.",
    proof: "The app keeps the time.",
    recap: "Some of you joined up the whole map. Some of you built a lovely bridge to nowhere.",
  },
};

/**
 * A85. Scored on the best word rather than the most words, so a player with
 * ten minutes and one good idea beats a player with ten minutes and a
 * thesaurus. Keeps it winnable on a phone between other things.
 */
const theLongWord: Challenge = {
  id: "A85",
  packIds: [CORE_PACK_ID],
  familyId: "word-grid",
  name: "The Long Word",
  type: "brain",
  kinds: ["immunity"],
  format: "word-grid",
  scoring: "highest",
  normalise: "raw",
  judging: "auto",
  result: "score",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "best-of-many",
  minutes: { typical: 12, cap: 25 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A85-t1", kind: "rule", text: "Nothing shorter than five letters counts." },
    { id: "A85-t2", kind: "rule", text: "No proper nouns, however much you argue for them." },
  ],
  copy: {
    drop: "Sixteen letters. Find the longest thing in them.",
    brief:
      "Build the longest word you can from the letters on the grid. You can keep trying until the deadline and only your best one counts.",
    proof: "The app checks the word against its list.",
    recap: "Somebody found an eleven. Nobody is quite sure it is a word.",
  },
};

/**
 * A86. The second physical, and like the first it carries the fairness rule —
 * a steady hand is a steady hand, but a phone on a train is not a phone on a
 * kitchen table, and personal-best scoring is what stops the challenge being
 * won by whoever happened to be sitting still.
 */
const steadyHands: Challenge = {
  id: "A86",
  packIds: [CORE_PACK_ID],
  familyId: "balance",
  name: "Steady Hands",
  type: "physical",
  kinds: ["immunity"],
  format: "tilt-balance",
  scoring: "longest",
  normalise: "personal-best",
  judging: "auto",
  result: "duration",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "best-of-three",
  minutes: { typical: 10, cap: 20 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [
    { id: "A86-t1", kind: "rule", text: "Standing up, with the phone on your flat palm." },
    { id: "A86-t2", kind: "rule", text: "Two hands on the phone, all the way through." },
  ],
  copy: {
    drop: "Keep it level. The moment it tips, you are done.",
    brief:
      "Hold the phone flat and keep the marker inside the ring. It drifts, and it gets harder the longer you last. Three goes, and your best one counts.",
    proof: "The app keeps the time.",
    recap: "Hands were shaking by the end of it.",
  },
  safetyNote: "Stand somewhere you would not mind dropping the phone, and not on anything.",
};

/**
 * A87. Social, and the one that gets people talking about each other rather
 * than at the screen. Scored against the group's real answer, so there is no
 * right answer to look up and no advantage in being clever — only in paying
 * attention to the people you are playing with.
 */
const readTheRoom: Challenge = {
  id: "A87",
  packIds: [CORE_PACK_ID],
  familyId: "read-the-group",
  name: "Read the Room",
  type: "social",
  kinds: ["immunity"],
  format: "ordering",
  scoring: "closest",
  normalise: "raw",
  judging: "auto",
  result: "ranking",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 10, cap: 20 },
  players: { min: 5 },
  units: ["week", "night"],
  seasonAware: true,
  twists: [
    { id: "A87-t1", kind: "rule", text: "You have to put yourself somewhere in the order." },
    { id: "A87-t2", kind: "rule", text: "No talking to anybody about it first." },
  ],
  copy: {
    drop: "Put everybody in order. The island already knows the answer.",
    brief:
      "Drag the players into the order you think they really come in. You are scored on how far off you are, not on getting it exactly right.",
    proof: "Your order, locked in at the deadline.",
    recap: "Some of you know this lot better than they know themselves.",
  },
};


/**
 * A104. Les's idea, 19 December 2026, after a photo stamped at a far-off railway station
 * won a scavenger hunt. Tribe against tribe, so it only fills the big slot before the
 * merge, and only where a full day fits.
 */
const farawayFriends: Challenge = {
  id: "A104",
  packIds: ["around-town", "workplace", "corporate"],
  familyId: "faraway-friends",
  name: "Faraway Friends",
  type: "social",
  kinds: ["immunity"],
  format: "far-photo",
  scoring: "highest",
  normalise: "raw",
  judging: "auto",
  result: "media",
  media: "photo",
  needsLocation: false,
  scope: "tribe",
  attempts: "best-of-many",
  aggregate: "sum-of-best-n",
  missed: "zero",
  openForHours: FAR_HOURS,
  audience: "adults",
  minutes: { typical: 5 },
  players: { min: 2 },
  units: ["week"],
  // No pose and no landmark. Only the distance counts, so the photo can be of anything.
  noTwist: true,
  twists: [],
  copy: {
    drop: "Who do you know on the other side of the world?",
    brief: "Send your camera to a friend, as far away as you can. They take a photo and it comes back with the kilometres. Most kilometres wins.",
    proof: "One photo of anything, taken through your link before the time runs out. If two come back, the longer one counts.",
    recap: "Some of you have friends all over the world. Some of you have a mate across the road.",
  },
  safetyNote: "It has to be somebody you know, not anybody you've paid.",
};

/**
 * The junior version. Written and switched off: see junior.ts. The contact is family, the
 * kilometres are measured from a town the organiser sets and never from the child, and
 * whoever runs the season looks at each photo before any player does.
 */
const farawayFriendsJunior: Challenge = {
  ...farawayFriends,
  id: "A104J",
  packIds: ["junior"],
  audience: "juniors",
  copy: {
    ...farawayFriends.copy,
    drop: "Who in your family is a long way from here?",
    brief: "Send your camera to a grown-up in your family, as far away as you can. They take a photo and it comes back with the kilometres. Most kilometres wins.",
  },
  safetyNote:
    "It has to be a grown-up in your family. Send the link with a parent or guardian beside you. Your coach sees the photo before anybody else does.",
};

/**
 * A107. Les's idea, 20 December 2026, and the first of the big ones where a whole tribe
 * plays on one board. The Try it page has a pretend tribe. In a season the map is on the
 * server and everybody's digs land on it. See dig.ts.
 */
const buriedTreasure: Challenge = {
  id: "A107",
  // The same packs as Faraway Friends as well as core, or that one would always be dealt first.
  packIds: [CORE_PACK_ID, "around-town", "workplace", "corporate"],
  familyId: "buried-treasure",
  name: "Buried Treasure",
  type: "brain",
  kinds: ["immunity"],
  format: "treasure-dig",
  scoring: "highest",
  normalise: "raw",
  judging: "auto",
  result: "score",
  media: "none",
  needsLocation: false,
  scope: "tribe",
  attempts: "one",
  openForHours: TREASURE_HOURS,
  minutes: { typical: 5 },
  players: { min: 3 },
  units: ["week"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  copy: {
    drop: "Somebody buried treasure on this island and lost the map. You've all got a shovel.",
    brief: "Everybody gets three digs: morning, lunch and night. Each dig shows you, and only you, where the nearest bag is. Somebody else has to dig it, so give them good directions. First tribe to find every bag wins.",
    proof: "The app keeps count of the bags.",
    recap: "Some of you know your east from your west. Some of you were lucky there's a compass.",
  },
};

/**
 * A108. Les's idea, 20 December 2026: the first thing in a season, and how everybody lands in a
 * tribe. The Try it page has nineteen pretend players. In a season it is one of the tribe
 * splits, and the server holds the deal: see `split.ts` in game core.
 */
const shellDig: Challenge = {
  id: "A108",
  trial: true,
  opensSeason: true,
  packIds: [CORE_PACK_ID],
  familyId: "shell-dig",
  name: "Shell Dig",
  type: "social",
  kinds: [],
  format: "shell-dig",
  // Never scored. Every challenge has to say something here.
  scoring: "highest",
  normalise: "raw",
  judging: "auto",
  result: "progress",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  openForHours: 24,
  minutes: { typical: 2 },
  players: { min: 4 },
  units: ["week"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  copy: {
    drop: "Welcome to the island. There's a shell on this beach with your name on it. Find it, and you'll find your tribe.",
    brief: "Dig around the beach until you find the shell with your name on it. Crack it open. The bandana inside is your tribe.",
    proof: "Nothing to prove. The bandana is yours.",
    recap: "Have a good look at your tribe. Now have a good look at the other lot. You'll be seeing plenty of them.",
  },
};

/**
 * Les's idea, 21 December 2026, from a game going round online where a rare right
 * answer scores more than a common one. Ours is rare against your own group, not
 * against millions of strangers, so it is a game about knowing the people you play
 * with. Every answer is picked from a list, so there is nothing to misspell and no
 * making one up. Numbered past the end of the sweeps, like A83 on.
 */
const amIUnique: Challenge = {
  id: "A109",
  packIds: [CORE_PACK_ID],
  familyId: "rare-pick",
  name: "Am I Unique",
  type: "social",
  kinds: ["quick-fire", "immunity"],
  format: "rare-pick",
  scoring: "highest",
  normalise: "raw",
  judging: "auto",
  result: "score",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 4 },
  players: { min: 6 },
  units: ["week", "night"],
  // Les's call, 21 December 2026: this one, every time. The rules for the three it
  // replaced (same letter, fifteen seconds, own tribe scores nothing) are still in
  // unique.ts and tested, so any of them can come back as a line here.
  sameTwist: true,
  twists: [{ id: "A109-t4", kind: "rule", text: "Not all answers are correct." }],
  copy: {
    drop: "You'll be given seven questions. Pick the answer you think nobody else will.",
    brief:
      "Seven questions, twenty-five seconds each. Pick your answer from the list. Nobody else picks it: 100 points. One other person: 50. Two others: 25. More than that: 10. A wrong answer: nothing. Most points wins.",
    proof: "Your seven answers, locked in.",
    recap: "So that's what everybody thinks of first. Here's who stayed away from it.",
  },
};

/**
 * Les's idea, 21 December 2026, from an online test of picture puzzles. Twenty, easy to
 * hard, and every one has a rule that can be worked out by looking. Never called a test
 * of how clever anybody is: it is a game, and the first six are there to be got right.
 * On trial until Les has played it and the difficulty feels right.
 */
const crackThePattern: Challenge = {
  id: "A110",
  packIds: [CORE_PACK_ID],
  familyId: "picture-patterns",
  name: "Crack the Pattern",
  type: "brain",
  kinds: ["immunity"],
  format: "pattern",
  scoring: "mostCorrect",
  normalise: "raw",
  judging: "auto",
  result: "score",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 7 },
  players: { min: 1 },
  units: ["week", "night"],
  noTwist: true,
  trial: true,
  twists: [],
  copy: {
    drop: "Twenty puzzles. The island starts off kind. It doesn't stay that way.",
    brief:
      "Twenty picture puzzles, easy ones first. Each has a rule. Work out the rule and tap the picture that fits. A wrong answer costs nothing, so always have a guess. Most right wins, and the quickest breaks a tie.",
    proof: "Your twenty answers, and how long they took.",
    recap: "Coconuts, clams and sticks. Who knew they could do that to people.",
  },
};

/**
 * A111. Les's idea, and the third of the big ones, tribe against tribe. On trial: the Try it
 * page has a pretend tribe, and a season needs the photos on the server and the street check
 * first. See letters.ts, and docs/test-season-notes.md for what was settled.
 */
const letterHunt: Challenge = {
  id: "A111",
  trial: true,
  packIds: ["around-town", "workplace", "corporate"],
  familyId: "letter-hunt",
  name: "Letter Hunt",
  type: "social",
  kinds: ["immunity"],
  format: "letter-hunt",
  scoring: "highest",
  normalise: "raw",
  judging: "auto",
  result: "score",
  media: "photo",
  needsLocation: true,
  scope: "tribe",
  attempts: "one",
  openForHours: 24,
  minutes: { typical: 10 },
  players: { min: 3 },
  units: ["week"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  copy: {
    drop: "I've hidden a phrase. Work out what it is, then go and find it, one letter at a time, on the street signs around you.",
    brief: "Crack your tribe's phrase from the clue. Then everybody finds one letter of it on a street sign and takes a photo. The photos spell it out. Best mark out of 100 wins.",
    proof: "Street signs only. The camera checks how close you are to the street on the sign, so you have to be there. No cheating.",
    recap: "Two tribes, one alphabet, and some very confused neighbours.",
  },
  safetyNote: "Stay on the footpath, watch for cars, and stop walking before you use your phone.",
};

/**
 * A112. Les's idea, 26 December 2026, from a game of arrows seen in an ad. Quick eyes, where
 * Hidden Crabs is careful thinking. The same terms as the other puzzles, but a wrong tap
 * costs time, or tapping everything would win. On trial until Les and Billy have played it.
 */
const freeTheEels: Challenge = {
  id: "A112",
  packIds: [CORE_PACK_ID],
  familyId: "eels",
  name: "Free the Eels",
  type: "brain",
  kinds: ["immunity", "return-duel"],
  format: "eel-pool",
  levels: levelsIn(EEL_LEVELS),
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "time",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 3 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  trial: true,
  copy: {
    drop: "The tide's gone out and the eels haven't. Somebody let them out, please.",
    brief:
      "Tap an eel and it swims out the way it's facing. It only gets out if nothing is in front of it, and a wrong tap adds 10 seconds. Empty the pool. Quickest wins.",
    proof: "The app keeps the time.",
    recap: "Some of you emptied that pool in no time. Some of you just upset the eels.",
  },
};

/**
 * A113. Les's idea, 26 December 2026, from a puzzle about finding cats. The careful one of
 * the pair. On trial until Les and Billy have played it.
 */
const hiddenCrabs: Challenge = {
  id: "A113",
  packIds: [CORE_PACK_ID],
  familyId: "hidden-crabs",
  name: "Hidden Crabs",
  type: "brain",
  kinds: ["immunity", "return-duel"],
  format: "crab-beach",
  levels: levelsIn(CRAB_LEVELS),
  scoring: "fastest",
  normalise: "raw",
  judging: "auto",
  result: "time",
  media: "none",
  needsLocation: false,
  scope: "individual",
  attempts: "one",
  minutes: { typical: 5 },
  players: { min: 1 },
  units: ["week", "night"],
  twists: [],
  noTwist: true,
  oncePerSeason: true,
  trial: true,
  copy: {
    drop: "There's a crab under every patch of sand. Mind your fingers.",
    brief:
      "Every patch of sand hides one crab. There's one in every row and one in every column, and crabs never touch, not even at the corners. Tap once to cross a square out, and again to dig. A wrong dig adds 20 seconds. Quickest wins.",
    proof: "The app keeps the time.",
    recap: "Some of you worked it out. Some of you dug up the whole beach.",
  },
};

/** Held back until a child-safety adviser has approved them. Not in the catalogue, so no season can find one. */
export const JUNIOR_CHALLENGES: Challenge[] = [farawayFriendsJunior];

export const CATALOGUE: Challenge[] = [
  whoSaidWhat,
  lightsInOrder,
  pairsInTheSand,
  chaseTheCrab,
  tenMinutesSomethingRed,
  bestCaption,
  whosTheTarget,
  watchAndAnswer,
  trueOrNot,
  stopOnTheMark,
  beatTheLight,
  closestWithoutGoingOver,
  splitTheDifference,
  oddOneOut,
  breakTheCode,
  carryTheFire,
  untangleTheRopes,
  buildTheBridges,
  theLongWord,
  steadyHands,
  readTheRoom,
  farawayFriends,
  buriedTreasure,
  shellDig,
  amIUnique,
  crackThePattern,
  letterHunt,
  freeTheEels,
  hiddenCrabs,
  ...(JUNIOR_APPROVED ? JUNIOR_CHALLENGES : []),
];

export function getChallenge(id: string): Challenge | undefined {
  return CATALOGUE.find((c) => c.id === id);
}
