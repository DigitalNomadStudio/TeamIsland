/**
 * The challenges scored on everybody's answers, against the local emulators:
 * answers in through the real server code, the two parts, and the scores at the
 * deadline.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run together.emulator
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createSeason, defaultSetup, type Player } from "@/modules/game-core";
import {
  QUESTION_BANK,
  captionsFor,
  getChallenge,
  openInstance,
  quizFor,
  roomList,
  scoreTogether,
  type Challenge,
  type ChallengeInstance,
} from "@/modules/challenge-engine";
import { getAdminDb } from "../admin";
import { paths } from "../collections";
import { enterFor, instanceDoc, instanceEntries } from "../challenges-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const SEASON = `together-${Date.now()}`;
const PEOPLE = ["ana", "ben", "cal", "dee", "eli", "fay", "gus", "hal"];
const OPENS = Date.parse("2027-02-05T09:00:00.000Z");
const DEADLINE = Date.parse("2027-02-07T09:00:00.000Z");
const PART_ONE = OPENS + 3_600_000;
const PART_TWO = DEADLINE - 3_600_000;

function player(id: string): Player {
  return {
    id,
    seasonId: SEASON,
    displayName: id[0].toUpperCase() + id.slice(1),
    role: "player",
    status: "in",
    reputation: 50,
    flagsLeft: 2,
    photoConsent: true,
    paid: true,
    isTestAccount: true,
  };
}

async function open(challengeId: string): Promise<{ challenge: Challenge; instance: ChallengeInstance }> {
  const challenge = getChallenge(challengeId)!;
  const instance = {
    ...openInstance({
      id: `i-${challengeId}`,
      seasonId: SEASON,
      challenge,
      periodIndex: 2,
      kind: "immunity",
      awardsImmunity: true,
      opensAt: new Date(OPENS).toISOString(),
      deadlineAt: new Date(DEADLINE).toISOString(),
      scope: "whole-game",
      eligiblePlayerIds: PEOPLE,
      seed: `${SEASON}/${challengeId}`,
    }),
    twistId: undefined,
    twist: undefined,
  };
  await instanceDoc(getAdminDb()!, SEASON, instance.id).set(JSON.parse(JSON.stringify(instance)));
  return { challenge, instance };
}

const send = (uid: string, instanceId: string, answer: unknown, at: number) =>
  enterFor(getAdminDb()!, uid, SEASON, instanceId, { score: 0, answer }, at);

describe.skipIf(!RUN)("group challenges against the emulators", { timeout: 120_000 }, () => {
  beforeAll(async () => {
    const db = getAdminDb()!;
    const made = createSeason(
      defaultSetup({ name: "Together island", startDate: "2027-02-01", playerCount: PEOPLE.length, formatId: "mini" }),
      "org",
      { id: SEASON },
    );
    await db.doc(paths.season(SEASON)).set({ ...made, status: "running", merged: true });
    await Promise.all(PEOPLE.map((id) => db.doc(paths.player(SEASON, id)).set(player(id))));
  });

  it("Read the Room: keeps each order with no score until the deadline", async () => {
    const { challenge, instance } = await open("A87");
    for (const p of PEOPLE) {
      const order = roomList(instance.seed!, PEOPLE, p, false);
      expect((await send(p, instance.id, { kind: "order", order }, PART_ONE)).ok).toBe(true);
    }
    const again = await send("ana", instance.id, { kind: "order", order: roomList(instance.seed!, PEOPLE, "ana", false) }, PART_ONE);
    expect(again.message).toMatch(/had your go/);
    const raw = await instanceEntries(getAdminDb()!, SEASON, instance.id);
    expect(raw).toHaveLength(8);
    expect(raw.every((e) => e.score === null && e.status === "submitted")).toBe(true);
    const scored = scoreTogether(raw, challenge, instance);
    expect(scored.every((e) => typeof e.score === "number")).toBe(true);
  });

  it("Split the Difference: refuses a number out of range", async () => {
    const { instance } = await open("A82");
    expect((await send("ana", instance.id, { kind: "number", value: 140 }, PART_ONE)).ok).toBe(false);
    expect((await send("ana", instance.id, { kind: "number", value: 40 }, PART_ONE)).ok).toBe(true);
    expect((await send("ben", instance.id, { kind: "number", value: 40 }, DEADLINE + 1000)).ok).toBe(false);
  });

  it("Best Caption: one entry through both parts, with the votes kept against the writers", async () => {
    const { challenge, instance } = await open("A71");
    for (const p of ["ana", "ben", "cal", "dee"]) {
      expect((await send(p, instance.id, { kind: "caption", text: `${p} on a raft` }, PART_ONE)).ok).toBe(true);
    }
    const db = getAdminDb()!;
    expect((await send("ana", instance.id, { kind: "caption", picks: [] }, PART_ONE)).ok).toBe(false);
    for (const p of ["ana", "ben", "cal", "dee"]) {
      const shown = captionsFor(await instanceEntries(db, SEASON, instance.id), instance.seed!, p);
      expect(shown).toHaveLength(3);
      expect((await send(p, instance.id, { kind: "caption", picks: shown.map((c) => c.id) }, PART_TWO)).ok).toBe(true);
    }
    // Somebody who missed part one can still vote.
    const late = captionsFor(await instanceEntries(db, SEASON, instance.id), instance.seed!, "eli");
    expect((await send("eli", instance.id, { kind: "caption", picks: late.slice(0, 3).map((c) => c.id) }, PART_TWO)).ok).toBe(true);
    const entries = await instanceEntries(db, SEASON, instance.id);
    expect(entries).toHaveLength(5);
    const scored = scoreTogether(entries, challenge, instance);
    const total = scored.reduce((n, e) => n + (e.score ?? 0), 0);
    expect(total).toBe(5 * (3 + 2 + 1));
    expect(scored.find((e) => e.playerId === "eli")?.partial).toBe(true);
  });

  it("Who Said What: answers in part one, guesses in part two, and nobody gets a taken question", async () => {
    const { challenge, instance } = await open("A09");
    const db = getAdminDb()!;
    for (const [i, p] of PEOPLE.entries()) {
      const said = QUESTION_BANK.slice(i * 3, i * 3 + 3).map((q) => ({ questionId: q.id, said: `${p} said ${q.id}` }));
      expect((await send(p, instance.id, { kind: "said", said }, PART_ONE)).ok).toBe(true);
    }
    const clash = await send("ana", instance.id, { kind: "said", said: [{ questionId: QUESTION_BANK[3].id, said: "mine" }] }, PART_ONE);
    expect(clash.ok).toBe(false);

    const whose = (said: string) => said.split(" ")[0];
    for (const p of PEOPLE) {
      const quiz = quizFor(await instanceEntries(db, SEASON, instance.id), instance.seed!, p);
      const guesses = quiz.map((q) => whose(q.said));
      expect((await send(p, instance.id, { kind: "said", guesses, ms: 30_000 }, PART_TWO)).ok).toBe(true);
    }
    const scored = scoreTogether(await instanceEntries(db, SEASON, instance.id), challenge, instance);
    expect(scored.every((e) => e.score === 8 && !e.partial)).toBe(true);
  });
});
