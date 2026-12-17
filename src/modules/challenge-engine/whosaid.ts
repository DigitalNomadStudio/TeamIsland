/**
 * Who Said What, in its two parts. Les's call, 17 December 2026.
 *
 * Part one: everybody picks three questions out of a hundred and answers them. Once a
 * question is picked nobody else can have it. Part two: the answers come back with the
 * names taken off, and you say whose each one is.
 *
 * Nothing checks that an answer is true, and nothing should. Lying is part of the game.
 *
 * Pure, and the same whether the people are real or pretend.
 */
import { seededOrder } from "./generate";

export const QUESTIONS_EACH = 3;
export const ANSWER_LENGTH = 50;
/** How long part one gives you, from the moment you see the questions. */
export const PICKING_MS = 5 * 60_000;

/**
 * A hundred, ten to a topic. They have to work for a nine-year-old and for a room of
 * accountants, so there is nothing here about money, health, faith, politics or love
 * lives, and nothing that assumes a sport or a job.
 *
 * Add to the end of a topic. The place in the list is the question's id.
 */
const TOPICS: Record<string, string[]> = {
  Food: [
    "What's the strangest thing you've ever eaten?",
    "What food can't you stand?",
    "What do you eat the wrong way?",
    "What have you never tasted?",
    "What's the worst thing you've ever cooked?",
    "What would you eat every day if you could?",
    "What do you put on toast that nobody else does?",
    "What snack do you hide from everybody?",
    "What did you refuse to eat as a kid?",
    "What's your order at the takeaway shop?",
  ],
  "Growing up": [
    "What did you want to be when you were five?",
    "What were you like at school?",
    "What chore did you hate the most?",
    "What smell takes you straight back to being a kid?",
    "What did you get into the most trouble for?",
    "What was your nickname?",
    "What was your favourite toy?",
    "What were you scared of when you were little?",
    "What did you collect?",
    "What did you believe for far too long?",
  ],
  Confessions: [
    "What can everybody else do that you can't?",
    "What do you pretend to like?",
    "What do you pretend to understand?",
    "What have you broken and never owned up to?",
    "What have you never done that most people have?",
    "What makes you cry every time?",
    "What song do you sing when nobody's around?",
    "What's the silliest thing you're scared of?",
    "What's the last thing you lied about?",
    "What do you still not know how to do?",
  ],
  "At home": [
    "What do you own far too many of?",
    "What do you talk to that can't talk back?",
    "What's the oldest thing you still wear?",
    "What's the messiest place in your home?",
    "What would you save first, after the people and the pets?",
    "What have you been meaning to fix for years?",
    "What does your family tease you about?",
    "What's the best name you've given a pet, or would?",
    "What's under your bed right now?",
    "What do you always lose?",
  ],
  Adventures: [
    "What's the silliest place you've been lost?",
    "What's the longest trip you've ever been on?",
    "What's the furthest from home you've been?",
    "What's the bravest thing you've done?",
    "What's the worst place you've ever slept?",
    "What animal have you had a run-in with?",
    "What's the best view you've ever seen?",
    "What would you never do again?",
    "Where would you go tomorrow if you could?",
    "What's the closest you've been to famous?",
  ],
  Oops: [
    "What's your clumsiest injury?",
    "What's the worst haircut you've had?",
    "What's the worst present you've ever given?",
    "What's the silliest thing you've bought?",
    "What's the latest you've ever been for something?",
    "What have you sent to the wrong person?",
    "What did you wear that you'd rather forget?",
    "What's the worst idea you've ever had?",
    "Who do people mix you up with?",
    "What have you walked into, fallen off or fallen in?",
  ],
  "Show-off": [
    "What's your party trick?",
    "What are you better at than anybody here?",
    "What have you won?",
    "What can you cook without a recipe?",
    "What impression can you do?",
    "What would you do with one hour on a stage?",
    "What do people always ask you to help with?",
    "What's the hardest thing you've learned?",
    "What do you know far too much about?",
    "What are you secretly proud of?",
  ],
  Habits: [
    "What time do you really get up?",
    "What would people say you do too much of?",
    "What do you do first thing in the morning?",
    "What do you always have in your bag?",
    "What do you do when you can't sleep?",
    "What word do you say too much?",
    "What's your strangest habit?",
    "What can't you start the day without?",
    "What do you always put off?",
    "What little thing drives you mad?",
  ],
  "What if": [
    "What would you do with a day nobody else had?",
    "What superpower would you want?",
    "What would your shop sell?",
    "What would be the title of your life story?",
    "What animal would you be?",
    "What would you ban if you were in charge?",
    "What year would you go back to?",
    "What would you do if you were invisible for an hour?",
    "What would your team of three be famous for?",
    "What one question would you ask the future?",
  ],
  "Island life": [
    "What one thing would you bring to the island?",
    "What would you miss first?",
    "What would be your job at camp?",
    "What would drive the others mad about you?",
    "How long would you last on your own?",
    "What would you do for a hot chip right now?",
    "What's your best camping trick?",
    "What would your raft be called?",
    "What will get you voted out?",
    "What's your secret plan?",
  ],
};

export interface AskedQuestion {
  /** "food-1". Kept on the answer, so it must not move. */
  id: string;
  topic: string;
  asks: string;
}

export const QUESTION_TOPICS = Object.keys(TOPICS);

export const QUESTION_BANK: AskedQuestion[] = Object.entries(TOPICS).flatMap(([topic, questions]) =>
  questions.map((asks, i) => ({
    id: `${topic.toLowerCase().replace(/[^a-z]+/g, "-")}-${i + 1}`,
    topic,
    asks,
  })),
);

export function askedQuestion(id: string): AskedQuestion | undefined {
  return QUESTION_BANK.find((q) => q.id === id);
}

/** One answer, as the player wrote it. True or not. */
export interface SaidAnswer {
  playerId: string;
  questionId: string;
  said: string;
}

/**
 * Why a player can't have a question, in words for them, or null when they can.
 *
 * It never says who has it. That would be half of part two given away.
 */
export function pickProblem(answers: SaidAnswer[], playerId: string, questionId: string): string | null {
  if (!askedQuestion(questionId)) return "That isn't one of the questions.";
  if (answers.some((a) => a.questionId === questionId && a.playerId !== playerId)) {
    return "Somebody already has that one. Pick another.";
  }
  const mine = answers.filter((a) => a.playerId === playerId);
  if (mine.some((a) => a.questionId === questionId)) return "You've answered that one.";
  if (mine.length >= QUESTIONS_EACH) return "You have your three.";
  return null;
}

/** Why an answer can't go in, or null when it can. Whether it's true is nobody's business. */
export function answerProblem(said: string): string | null {
  const length = said.trim().length;
  if (length === 0) return "Write something first.";
  if (length > ANSWER_LENGTH) return `Keep it short. ${length - ANSWER_LENGTH} too many letters.`;
  return null;
}

export interface PeerQuestion {
  questionId: string;
  asks: string;
  said: string;
  answerId: string;
  /** Four players, the right one among them, and never the one being asked. */
  optionIds: string[];
}

/**
 * Part two, for one player. Nobody is asked about themselves. Otherwise everybody gets
 * the same answers in the same order, and everybody on the island comes up once before
 * anybody comes up twice.
 */
export function peerQuiz(seed: string, answers: SaidAnswer[], playerId: string, length = 8): PeerQuestion[] {
  const others = [...new Set(answers.map((a) => a.playerId))].filter((id) => id !== playerId);
  const seen: Record<string, number> = {};
  return seededOrder(answers, `${seed}:answers`)
    .map((a) => ({ a, turn: (seen[a.playerId] = (seen[a.playerId] ?? 0) + 1) }))
    .sort((x, y) => x.turn - y.turn)
    .map(({ a }) => a)
    .filter((a) => a.playerId !== playerId && askedQuestion(a.questionId))
    .slice(0, length)
    .map((a) => {
      const wrong = seededOrder(others.filter((id) => id !== a.playerId), `${seed}:${a.questionId}`).slice(0, 3);
      return {
        questionId: a.questionId,
        asks: askedQuestion(a.questionId)!.asks,
        said: a.said,
        answerId: a.playerId,
        optionIds: seededOrder([a.playerId, ...wrong], `${seed}:${a.questionId}:in`),
      };
    });
}
