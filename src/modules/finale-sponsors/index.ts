/** The finale and sponsors. See README.md for the module interface. */
export {
  FINALE_COUNCIL_ID,
  FINALE_DOC_ID,
  FINALE_TIMING,
  WORDS_MAX,
  finaleReadiness,
  openFinale,
  sayToJury,
  openJuryVote,
  readVotesNow,
  everyJurorIn,
  finaleStage,
  crown,
  wordsOf,
} from "./finale";
export type { Finale, FinaleWord, FinaleStage, Readiness, ReadinessArgs, Refused } from "./finale";
export { finaleOpenNews, juryVoteNews, prizeLine, winnerNews } from "./news";
export type { FinaleNews } from "./news";
