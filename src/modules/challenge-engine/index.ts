/** Challenge engine. See README.md for the module interface. */
export * from "./packs";
export { CATALOGUE, CORE_PACK_ID, JUNIOR_CHALLENGES, getChallenge } from "./catalogue";
export { anyFailed, anyPending, checksSummary, runAutoChecks, twistOf } from "./checks";
export type { AutoCheckArgs } from "./checks";
export {
  FALSE_START_MS,
  ISLAND_SYMBOLS,
  PAIRS_MISS_MS,
  barAt,
  codeBroken,
  codeHints,
  codedLine,
  distanceFrom,
  HUNT_COLOURS,
  HUNT_MS,
  hiddenNumber,
  huntColour,
  huntExample,
  CRAB_REACH,
  crabMs,
  crabSpots,
  holdRivals,
  lightSequence,
  lightWaits,
  loreRun,
  markPoints,
  markRun,
  pairsBoard,
  pairsScore,
  pretendScores,
  seededOrder,
  steadyDrift,
  steadyRing,
  type CodedLine,
  type HuntColour,
} from "./generate";
export { DEFAULT_LEVEL, LEVELS, LEVEL_NAMES, levelFor, levelOf } from "./levels";
export type { Level, LevelChoice } from "./levels";
export {
  FIRE_HINT_MS,
  boardSeed,
  fireBoard,
  fireHint,
  fireReaches,
  stoppedShort,
  torchesLit,
  turnPiece,
  type FireBoard,
} from "./fire";
export {
  ROPE_AREA,
  ROPE_HINT_MS,
  onSand,
  ropeBoard,
  ropeHint,
  ropesCaught,
  type RopeBoard,
  type Spot,
} from "./ropes";
export {
  EEL_HINT_MS,
  EEL_WRONG_MS,
  WAYS,
  eelHint,
  eelInTheWay,
  eelPool,
  wayOut,
  type EelPool,
} from "./eels";
export {
  CRAB_HINT_MS,
  CRAB_WRONG_MS,
  crabBeach,
  crabHint,
  crabRulesOut,
  type CrabBeach,
} from "./crabs";
export {
  BRIDGE_HINT_MS,
  allJoined,
  bridgeBoard,
  bridgeHint,
  bridgeMove,
  bridgesOn,
  crossingsOf,
  inTheWay,
  islandsCutOff,
  islandsDone,
  type BridgeBoard,
} from "./bridges";
export {
  DIGS_EACH,
  bagsFound,
  digsEach,
  directions,
  follow,
  muddled,
  nearestBag,
  pretendDig,
  pretendTribe,
  treasureMap,
  treasureWinner,
  type TreasureMap,
} from "./treasure";
export {
  FEWEST_LETTERS,
  FIRST_IN_MARKS,
  FIRST_LETTER_MS,
  GUESS_LOCK_MS,
  LETTER_POINTS,
  MOST_LETTERS,
  PHRASE_PAIRS,
  SCARCE_LETTERS,
  freeLetters,
  letterMark,
  letterWinner,
  lettersFor,
  lettersOf,
  phraseCracked,
  phrasesFor,
  shownSpots,
  type LetterFound,
  type Phrase,
  type PhrasePair,
} from "./letters";
export {
  EXILE_SIDE,
  allFound,
  digSideOf,
  digSquare,
  digTimes,
  digTribes,
  digTurn,
  diggersOn,
  digsLanded,
  digsReady,
  digsWaiting,
  rankDigs,
  sideMap,
  type Dig,
  type DigTurn,
} from "./dig";
export { SHELL_DIGS, dealBandanas, shellHunt, type BandanaColour, type Find } from "./shells";
export { bestGo, goSeed, goesFor } from "./goes";
export type { Go } from "./goes";
export {
  CAPTION_POINTS,
  TARGET_CHANGES,
  TARGET_MS,
  captionProblem,
  captionScores,
  targetCounts,
  targeted,
} from "./group";
export {
  ANSWER_LENGTH,
  PICKING_MS,
  QUESTIONS_EACH,
  QUESTION_BANK,
  QUESTION_TOPICS,
  answerProblem,
  askedQuestion,
  peerQuiz,
  pickProblem,
} from "./whosaid";
export type { AskedQuestion, PeerQuestion, SaidAnswer } from "./whosaid";
export {
  CROWD_MAX,
  ROOM_QUESTIONS,
  ROOM_SIZE,
  captionsFor,
  crowdMark,
  everybodyIn,
  groupOrder,
  groupStage,
  groupTodo,
  numberProblem,
  picksNeeded,
  placesOut,
  quizFor,
  revealTogether,
  roomList,
  roomQuestion,
  scoreClosed,
  scoreTogether,
  scoredTogether,
  takeAnswer,
  takenQuestions,
} from "./together";
export type { CaptionShown, GroupFormat, GroupReveal, GroupStage, QuizShown, TakenAnswer } from "./together";
export { ODD_ROUNDS, ODD_SHAPES, oddRounds, oddSlips, oddSpeed } from "./odd";
export type { OddRound, OddShape } from "./odd";
export {
  firstLetter,
  letterRule,
  pickAllowed,
  pretendPicks,
  UNIQUE_COUNT,
  UNIQUE_QUESTIONS,
  uniquePoints,
  uniqueQuestions,
  uniqueScores,
  uniqueSeconds,
} from "./unique";
export type { UniqueQuestion } from "./unique";
export {
  PATTERN_COUNT,
  patternPuzzles,
  patternScore,
  pictureWords,
} from "./pattern";
export type { PatternFrame, PatternPuzzle, PatternThing, Picture, Placed } from "./pattern";
export {
  GRID_SIZE,
  PLANTED_WORDS,
  WORD_LIST_URL,
  fitsGrid,
  letterGrid,
  shortestWord,
  wordProblem,
  wordSet,
} from "./words";
export type { IslandSymbol, LoreQuestion, Mark, PairSymbol } from "./generate";
export {
  FAMILY_COOLDOWN,
  QUICK_FIRE_MINUTES,
  pickChallenges,
} from "./pick";
export type { PickArgs, PickResult, PickedChallenge } from "./pick";
export * from "./types";
export {
  TWISTS,
  drawTwist,
  openInstance,
  ladderFor,
  closeInstance,
  isOpen,
  isPastDeadline,
  minutesLeft,
  stampEntry,
  checkEntry,
  submitEntry,
  missedBy,
  strikeEntry,
} from "./entries";
export type { OpenInstanceArgs, StampArgs, SubmitArgs } from "./entries";
export {
  RANKLESS_MODES,
  ranksLowestFirst,
  normaliseApplies,
  rankEntries,
  scoreEntry,
  settleChallenge,
} from "./score";
export type { Marks, RankOptions, RankedLadder, SettleArgs } from "./score";
export { settleWeek } from "./week";
export type { PlayedChallenge, SettleWeekArgs, WeekResult } from "./week";
export { DEFAULT_AGGREGATE, aggregateTribes, winningTribe } from "./tribes";
export type { AggregateArgs, TribeStanding } from "./tribes";
export { entriesInside, fenceFor, insideFence, isFenced, sameSide } from "./fence";
export {
  PANEL_OPENS_AT,
  PANEL_HOURS,
  BUNKER_GROUNDS,
  DEFAULT_REQUESTS_PER_TEAM,
  groundsFor,
  askBunker,
  backRequest,
  withdrawRequest,
  checkAsk,
  bunkerClosesAt,
  settleWithoutPanel,
  panelShouldRule,
  bunkerStage,
  caseRole,
  panelMembers,
  panelIsOpen,
  bunkerAllowance,
  checkRequest,
  raiseRequest,
  hostFirstCall,
  hostCallFor,
  applyHostCall,
  castPanelVote,
  rulePanel,
  verdictSummary,
} from "./bunker";
export type { AskArgs, BackArgs, CaseRole, RaiseArgs } from "./bunker";
export { duePicks, entryIdFor, instanceFromPick, instanceIdFor, planAsDealt, slotOf, takeEntry } from "./season";
export type { InstanceFromPickArgs, TakeEntryArgs } from "./season";
export {
  FAR_HOURS,
  FAR_REFUSALS,
  MAX_ARRIVALS,
  PHOTO_DAYS_AFTER_FINALE,
  bankKm,
  beatsBanked,
  checkArrival,
  farTally,
  firstName,
  kmBetween,
  kmWords,
  photosGoneBy,
  readPlace,
  townPlace,
} from "./far";
export type { FarArrival, FarLine, FarRefusal, FarTally, Place } from "./far";
export { JUNIOR_APPROVED } from "./junior";
export { cleanJpeg } from "./photo";
export { WALL_MIN_AGAINST, canAppeal, castWallVote, wallCall, wallOutcome } from "./wall";
export type { WallCall, WallVote } from "./wall";
