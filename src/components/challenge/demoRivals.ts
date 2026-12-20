/**
 * What the pretend rivals on `/play` put, for the challenges that need everybody
 * else's answer before anybody has a score. A live season never comes here.
 *
 * Made to the same rules a phone is held to, so the scoring behind the ladder is
 * the real one.
 */
import {
  aboutQuestions,
  asksFor,
  everybodyIn,
  roomList,
  shotRules,
  targetsFor,
  type Answer,
  type ChallengeInstance,
  type TogetherFormat,
} from "@/modules/challenge-engine";

/** Six words or fewer, nobody named, and they suit any of the pictures. */
export const DEMO_CAPTIONS = [
  "This was not in the brochure.",
  "Nobody move. It can smell fear.",
  "Day one. Already regretting it.",
  "Tell the others I was brave.",
  "We never speak of this again.",
  "Honestly, still better than Monday.",
  "Act natural.",
];

/** A number that stays the same for the same words. */
function pick(text: string, of: number): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) % of;
}

export const demoCaptionId = (i: number) => `caption-${i}`;

export function rivalAnswer(format: TogetherFormat, instance: ChallengeInstance, rival: string, index: number): Answer {
  const seed = instance.seed ?? instance.id;
  const everybody = everybodyIn(instance);
  switch (format) {
    case "peer-quiz":
      return {
        kind: "about",
        mine: aboutQuestions(seed).map((q) => pick(`${rival}:${q.id}`, 2) as 0 | 1),
        guesses: asksFor(seed, everybody, rival).map((_, i) => pick(`${rival}:guess:${i}`, 2) as 0 | 1),
        ms: 20_000 + pick(rival, 30_000),
      };
    case "caption": {
      const others = DEMO_CAPTIONS.map((_, i) => demoCaptionId(i)).filter((_, i) => i !== index);
      const ranking = ["mine", ...others].sort((a, b) => pick(rival + a, 1_000) - pick(rival + b, 1_000));
      return { kind: "caption", id: demoCaptionId(index), text: DEMO_CAPTIONS[index], ranking };
    }
    case "allocation": {
      const targets = targetsFor(instance, rival);
      const { each, spend } = shotRules(instance.twistId, targets.length);
      const at: string[] = [];
      for (let i = 0; at.length < spend; i++) {
        const id = targets[pick(`${rival}:shot:${i}`, targets.length)];
        if (at.filter((x) => x === id).length < each) at.push(id);
      }
      return { kind: "shots", at };
    }
    case "group-guess": {
      const value = 12 + pick(`${rival}:${seed}`, 60);
      return { kind: "number", value: value % 10 === 0 ? value + 1 : value };
    }
    case "ordering": {
      const list = roomList(seed, everybody, rival, instance.twistId === "A87-t1");
      // Mostly of one mind, so that there is a group order worth guessing at.
      const place = (id: string) => pick(`${seed}:${id}`, 100) + pick(`${rival}:${id}`, 40);
      return { kind: "order", order: list.sort((a, b) => place(a) - place(b)) };
    }
  }
}
