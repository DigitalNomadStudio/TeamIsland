/**
 * The challenges that wait for everybody, against the local database emulator:
 * answers go in and stay put, captions shut and are ranked blind, and the scores
 * only exist once they are all in.
 *
 * Skipped unless the emulator is running. See bunker.emulator.test.ts for how.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { defaultSetup, planSeason, type Player, type PlayerStatus, type Season } from "@/modules/game-core";
import {
  captionsShutAt,
  entryIdFor,
  getChallenge,
  openInstance,
  rankEntries,
  scoreTogether,
  type Challenge,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";
import { exileResults } from "@/modules/exile";
import { getAdminDb } from "../admin";
import { captionsToRank, enterFor, instanceDoc, instanceEntries, rankCaptionsFor } from "../challenges-server";
import { paths } from "../collections";
import { notifySeason, type PushMessage } from "../notify-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const SEASON = `t-${Date.now()}`;
const HOUR = 3_600_000;
const IN = ["tia", "bo", "cas", "dev"];
const OUT = ["xi", "yan"];
const setup = { ...defaultSetup({ playerCount: 8, startDate: "2027-02-01", finalistCount: 3 }), hostId: "vela" };
const plan = planSeason(setup);
const OPENS = Date.parse("2027-02-12T09:00:00.000Z");
const DEADLINE = OPENS + 72 * HOUR;

const player = (id: string, status: PlayerStatus): Player => ({
  id,
  seasonId: SEASON,
  displayName: id[0].toUpperCase() + id.slice(1),
  role: "player",
  tribeId: "t1",
  status,
  reputation: 50,
  flagsLeft: 2,
  photoConsent: true,
  paid: true,
  isTestAccount: true,
});

describe.skipIf(!RUN)("challenges scored on everybody's answers, end to end", () => {
  const db = getAdminDb()!;
  const challenge = (id: string) => getChallenge(id) as Challenge;

  /** Opened by hand, so the test says which challenge and which twist. */
  async function open(challengeId: string, slot: string, twistId?: string): Promise<ChallengeInstance> {
    const instance = {
      ...openInstance({
        id: slot,
        seasonId: SEASON,
        challenge: challenge(challengeId),
        periodIndex: 2,
        kind: "immunity",
        awardsImmunity: true,
        opensAt: new Date(OPENS).toISOString(),
        deadlineAt: new Date(DEADLINE).toISOString(),
        scope: "whole-game",
        eligiblePlayerIds: IN,
        exilePlayerIds: OUT,
        seed: `${SEASON}/${slot}`,
      }),
      twistId: twistId ?? "none",
    };
    await instanceDoc(db, SEASON, slot).set(instance);
    return instance;
  }
  const enter = (id: string, slot: string, answer: unknown, at = OPENS + HOUR) =>
    enterFor(db, id, SEASON, slot, { answer, twistMet: true }, at);
  const stored = async (id: string, slot: string) =>
    (await db.doc(`${paths.entries(SEASON)}/${entryIdFor(slot, id)}`).get()).data() as Entry;

  beforeAll(async () => {
    await db.doc(paths.season(SEASON)).set({
      id: SEASON, status: "running", organiserId: "org", merged: true, setup, plan,
    } as unknown as Season);
    for (const id of IN) await db.doc(paths.player(SEASON, id)).set(player(id, "in"));
    for (const id of OUT) await db.doc(paths.player(SEASON, id)).set(player(id, "exile"));
    await db.doc(`users/tia/devices/phone`).set({ token: "tia-phone" });
  });

  it("keeps a number unscored until it is asked for, then ranks each ladder on the same mark", async () => {
    const instance = await open("A82", "p2-0");
    for (const [id, value] of [["tia", 30], ["bo", 40], ["cas", 50], ["xi", 60], ["yan", 45]] as const) {
      expect(await enter(id, "p2-0", { kind: "number", value })).toMatchObject({ ok: true });
    }
    expect(await stored("tia", "p2-0")).toMatchObject({ status: "submitted", score: null, answer: { value: 30 } });
    expect((await enter("tia", "p2-0", { kind: "number", value: 1 })).message).toMatch(/had your go/);
    expect((await enter("dev", "p2-0", { kind: "number", value: 400 })).message).toMatch(/nought to a hundred/);
    expect((await enterFor(db, "dev", SEASON, "p2-0", { score: 0 }, OPENS + HOUR)).ok).toBe(false);

    const entries = await instanceEntries(db, SEASON, "p2-0");
    const main = rankEntries(
      scoreTogether(entries, challenge("A82"), instance).filter((e) => IN.includes(e.playerId)),
      { mode: "closest", eligiblePlayerIds: IN },
    ).standings;
    // The average of all five is 45, so thirty is dead on.
    expect(main[0]).toMatchObject({ playerId: "tia", value: 0 });
    expect(main.at(-1)).toMatchObject({ playerId: "dev", state: "did-not-submit" });
    const [exile] = exileResults([instance], entries, DEADLINE + 1);
    expect(exile.ranks).toEqual({ yan: 1, xi: 2 });
  });

  it("takes shots at your own ladder only", async () => {
    await open("A59", "p2-1");
    expect((await enter("tia", "p2-1", { kind: "shots", at: ["bo", "bo", "xi"] })).message).toMatch(/cannot shoot/);
    expect((await enter("tia", "p2-1", { kind: "shots", at: ["bo", "bo", "cas"] })).ok).toBe(true);
    expect((await enter("xi", "p2-1", { kind: "shots", at: ["yan", "yan", "yan"] })).ok).toBe(true);
  });

  it("runs Best Caption in two sittings", async () => {
    const instance = await open("A71", "p2-2", "A71-t2");
    const shut = Date.parse(captionsShutAt(instance));
    const write = (id: string, text: string, at?: number) => enter(id, "p2-2", { kind: "caption", id, text }, at);

    expect((await write("tia", "Bo planned all of this")).message).toMatch(/names Bo/);
    expect((await write("tia", "go away and die")).message).toMatch(/to their face/);
    for (const [id, text] of [["tia", "Act natural."], ["bo", "Not in the brochure."], ["cas", "Still better than Monday."], ["xi", "We never speak of this."]]) {
      expect(await write(id, text)).toMatchObject({ ok: true });
    }
    expect((await write("dev", "Too late", shut)).message).toMatch(/Captions have shut/);

    // Nothing about a caption says whose it is.
    const toRank = captionsToRank(await instanceEntries(db, SEASON, "p2-2"), "tia");
    expect(toRank.map((c) => c.text).sort()).toEqual(["Not in the brochure.", "Still better than Monday.", "We never speak of this."]);
    for (const c of toRank) expect([...IN, ...OUT].some((id) => c.id === id || c.id.includes(`_${id}`))).toBe(false);
    const idOf = async (id: string) => {
      const { answer } = await stored(id, "p2-2");
      return answer?.kind === "caption" ? answer.id : "";
    };
    const [a, b, c, x] = await Promise.all(["tia", "bo", "cas", "xi"].map(idOf));

    const rank = (id: string, ranking: unknown, at = shut + HOUR) => rankCaptionsFor(db, id, SEASON, "p2-2", ranking, at);
    expect((await rank("tia", [b, c, x], shut - HOUR)).message).toMatch(/still coming in/);
    expect((await rank("tia", [b, c, x], DEADLINE + 1)).message).toMatch(/deadline has gone/);
    expect((await rank("dev", [a, b, c])).message).toMatch(/everybody who wrote one|wrote a caption/);
    expect((await rank("tia", [a, b, c])).ok).toBe(false);
    expect((await rank("tia", "nonsense")).ok).toBe(false);

    // The buzz, to whoever has not ranked yet, and only once.
    const sent: { tokens: string[]; message: PushMessage }[] = [];
    const sender = {
      send: async (tokens: string[], message: PushMessage) => {
        sent.push({ tokens, message });
        return { delivered: tokens.length, deadTokens: [], errors: [] };
      },
    };
    await notifySeason(db, sender, SEASON, shut + 60_000);
    await notifySeason(db, sender, SEASON, shut + 120_000);
    expect(sent.filter((s) => s.message.url.endsWith("/challenges/p2-2")).map((s) => s.tokens)).toEqual([["tia-phone"]]);

    expect(await rank("tia", [b, c, x])).toEqual({ ok: true });
    expect((await rank("tia", [c, b, x])).message).toMatch(/already in/);
    expect(await rank("bo", [a, c, x])).toEqual({ ok: true });
    expect(await rank("xi", [b, a, c])).toEqual({ ok: true });

    const scored = scoreTogether(await instanceEntries(db, SEASON, "p2-2"), challenge("A71"), instance);
    const score = (id: string) => scored.find((e) => e.playerId === id)!;
    expect([score("tia").score, score("bo").score, score("cas").score]).toEqual([5, 6, 5]);
    // Cas wrote one and never came back to rank.
    const standings = rankEntries(scored.filter((e) => IN.includes(e.playerId)), { mode: "peerVote", eligiblePlayerIds: IN }).standings;
    expect(standings.map((s) => s.playerId)).toEqual(["bo", "tia", "cas", "dev"]);
  });
});
