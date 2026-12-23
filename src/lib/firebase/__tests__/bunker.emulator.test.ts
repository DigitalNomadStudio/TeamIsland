/**
 * A challenge and the bunker end to end against the local database emulator:
 * the challenge opens on its day, four players enter it, one tribe sends an
 * entry to the bunker, a teammate backs it, the host checks the stamp, and the
 * panel of everybody who is out rules.
 *
 * Skipped unless the emulator is running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run bunker.emulator
 */
import { beforeAll, describe, expect, it } from "vitest";
import { defaultSetup, planSeason, type Player, type PlayerStatus, type Season } from "@/modules/game-core";
import { entryIdFor, instanceIdFor, type Entry } from "@/modules/challenge-engine";
import { roomId } from "@/modules/messaging";
import { getAdminDb } from "../admin";
import { chatPaths, type LineDoc } from "../chat-docs";
import { paths } from "../collections";
import { enterFor, openDueChallenges, seasonInstances } from "../challenges-server";
import { askFor, backFor, bunkerBoardFor, settleDueCases, voteFor, withdrawFor, type StoredCase } from "../bunker-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const SEASON = `b-${Date.now()}`;
const HOUR = 3_600_000;

const setup = { ...defaultSetup({ playerCount: 8, startDate: "2027-02-01", finalistCount: 3 }), hostId: "vela" };
const plan = planSeason(setup);

function player(id: string, tribeId: string, status: PlayerStatus = "in"): Player {
  return {
    id,
    seasonId: SEASON,
    displayName: id[0].toUpperCase() + id.slice(1),
    role: "player",
    tribeId,
    status,
    reputation: 50,
    flagsLeft: 2,
    photoConsent: true,
    paid: true,
    isTestAccount: true,
  };
}

describe.skipIf(!RUN)("a challenge and the bunker, end to end", () => {
  const db = getAdminDb()!;
  let instanceId = "";
  let opensAt = 0;
  let deadlineAt = 0;
  let after = 0;

  const caseOf = async (id: string) => (await db.doc(`${paths.season(SEASON)}/disputes/${id}`).get()).data() as StoredCase;
  const entryOf = async (playerId: string) =>
    (await db.doc(`${paths.entries(SEASON)}/${entryIdFor(instanceId, playerId)}`).get()).data() as Entry;

  beforeAll(async () => {
    const season = { id: SEASON, status: "running", organiserId: "org", merged: false, setup, plan } as unknown as Season;
    await db.doc(paths.season(SEASON)).set(season);
    const people = [
      player("ana", "t1"),
      player("bo", "t1"),
      player("cas", "t2"),
      player("zoe", "t2"),
      // Two out: not a panel yet.
      player("xi", "t1", "exile"),
      player("yan", "t2", "exile"),
    ];
    for (const p of people) await db.doc(paths.player(SEASON, p.id)).set(p);
    for (const [id, name] of [["t1", "Kauri"], ["t2", "Tide"]]) {
      await db.doc(`${paths.tribes(SEASON)}/${id}`).set({ id, name, seasonId: SEASON, colour: "#fff", merged: false, memberIds: [] });
    }

    const first = plan.periods.flatMap((p) => p.challenges)[0];
    opensAt = Date.parse(first.opensAt);
    deadlineAt = Date.parse(first.deadlineAt);
    after = deadlineAt + HOUR;
  });

  it("opens the challenge on its day, once", async () => {
    expect(await openDueChallenges(db, SEASON, opensAt - 1)).toEqual([]);
    const opened = await openDueChallenges(db, SEASON, opensAt + HOUR);
    expect(opened).toContain(instanceIdFor({ periodIndex: 1, slot: 0 }));
    expect(await openDueChallenges(db, SEASON, opensAt + 2 * HOUR)).toEqual([]);
    const instance = (await seasonInstances(db, SEASON)).find((i) => i.id === "p1-0")!;
    instanceId = instance.id;
    expect(instance.eligiblePlayerIds.sort()).toEqual(["ana", "bo", "cas", "zoe"]);
    expect(instance.scope).toBe("per-tribe");
    // Whichever one was dealt, this is about photos: only some challenges can be disputed.
    await db.doc(`${paths.challenges(SEASON)}/${instanceId}`).set({ challengeId: "A37" }, { merge: true });
  });

  it("takes one entry each, stamped with the server's clock", async () => {
    for (const [i, id] of ["ana", "bo", "cas", "zoe"].entries()) {
      const answer = await enterFor(db, id, SEASON, instanceId, { score: 5 + i, twistMet: true }, opensAt + (i + 2) * HOUR);
      expect(answer.ok).toBe(true);
    }
    const again = await enterFor(db, "ana", SEASON, instanceId, { score: 99 }, opensAt + 9 * HOUR);
    expect(again.ok).toBe(false);
    expect(again.message).toMatch(/had your go/);
    expect((await entryOf("zoe")).stamp.takenAt).toBe(new Date(opensAt + 5 * HOUR).toISOString());
    expect((await entryOf("zoe")).tribeId).toBe("t2");
  });

  it("refuses an entry after the deadline, in plain words", async () => {
    await db.doc(`${paths.entries(SEASON)}/${entryIdFor(instanceId, "bo")}`).delete();
    const answer = await enterFor(db, "bo", SEASON, instanceId, { score: 1 }, deadlineAt + 1);
    expect(answer.ok).toBe(false);
    expect(answer.message).toBeTruthy();
    // Put Bo's go back as it was.
    expect((await enterFor(db, "bo", SEASON, instanceId, { score: 6, twistMet: true }, opensAt + 3 * HOUR)).ok).toBe(true);
  });

  it("only takes a reason that fits the challenge", async () => {
    const odd = await askFor(db, "ana", SEASON, entryIdFor(instanceId, "zoe"), "word", "", after);
    expect(odd.ok).toBe(false);
    await db.doc(`${paths.challenges(SEASON)}/${instanceId}`).set({ challengeId: "A02" }, { merge: true });
    expect((await askFor(db, "ana", SEASON, entryIdFor(instanceId, "zoe"), "colour", "", after)).ok).toBe(false);
    await db.doc(`${paths.challenges(SEASON)}/${instanceId}`).set({ challengeId: "A37" }, { merge: true });
  });

  it("stays inside the tribe when the challenge did, and the other tribe never sees it", async () => {
    const ref = db.doc(`${paths.challenges(SEASON)}/${instanceId}`);
    await ref.set({ kind: "quick-fire" }, { merge: true });
    expect((await askFor(db, "ana", SEASON, entryIdFor(instanceId, "zoe"), "colour", "", after)).message).toMatch(/inside each tribe/);
    const asked = await askFor(db, "ana", SEASON, entryIdFor(instanceId, "bo"), "colour", "", after);
    expect(asked.ok).toBe(true);
    const seenBy = async (id: string) => (await bunkerBoardFor(db, id, SEASON, after)).cases.find((c) => c.id === asked.caseId);
    expect(await seenBy("bo")).toMatchObject({ role: "answering", canBack: false });
    expect(await seenBy("cas")).toBeUndefined();
    expect(await seenBy("xi")).toBeDefined();
    expect((await withdrawFor(db, "ana", SEASON, asked.caseId!)).ok).toBe(true);
    await ref.set({ kind: "immunity" }, { merge: true });
  });

  let first = "";
  it("lets one player ask and refuses their own tribe's entry", async () => {
    const own = await askFor(db, "ana", SEASON, entryIdFor(instanceId, "bo"), "colour", "", after);
    expect(own.ok).toBe(false);
    expect(own.message).toMatch(/your own tribe/);

    const asked = await askFor(db, "ana", SEASON, entryIdFor(instanceId, "zoe"), "colour", "That is not pink.", after);
    expect(asked.ok).toBe(true);
    first = asked.caseId!;
    expect((await caseOf(first)).status).toBe("awaiting-backer");
  });

  it("shows the raising side who asked and offers the backer the button", async () => {
    const bo = await bunkerBoardFor(db, "bo", SEASON, after);
    const view = bo.cases.find((c) => c.id === first)!;
    expect(view.canBack).toBe(true);
    expect(view.askedByName).toBe("Ana");
    expect(view.raisedBy).toBe("Kauri");
    expect(bo.allowance?.left).toBe(3);

    const zoe = await bunkerBoardFor(db, "zoe", SEASON, after);
    const theirs = zoe.cases.find((c) => c.id === first)!;
    expect(theirs.role).toBe("answering");
    expect(theirs.canBack).toBe(false);
    expect(theirs.askedByName).toBeUndefined();
  });

  it("will not take a backer from the other tribe", async () => {
    const answer = await backFor(db, null, "cas", SEASON, first, after, null);
    expect(answer.ok).toBe(false);
  });

  it("stands the entry when the stamp cannot settle it and there is no panel yet", async () => {
    const answer = await backFor(db, null, "bo", SEASON, first, after + 60_000, null);
    expect(answer.ok).toBe(true);
    const settled = await caseOf(first);
    expect(settled.status).toBe("settled");
    expect(settled.noPanel).toBe(true);
    expect(settled.verdict).toBe("stands");
    expect(settled.firstCallLine).toBeTruthy();
    expect(settled.verdictLine).toBeTruthy();
    expect((await entryOf("zoe")).status).toBe("scored");
    expect((await bunkerBoardFor(db, "ana", SEASON, after)).allowance?.left).toBe(2);
  });

  let second = "";
  it("sends the next one to the panel once three are out", async () => {
    await db.doc(paths.player(SEASON, "uma")).set(player("uma", "t2", "jury"));
    const asked = await askFor(db, "bo", SEASON, entryIdFor(instanceId, "cas"), "question", "", after + 2 * HOUR);
    second = asked.caseId!;
    const withdrawnByOther = await withdrawFor(db, "ana", SEASON, second);
    expect(withdrawnByOther.ok).toBe(false);
    expect((await backFor(db, null, "ana", SEASON, second, after + 2 * HOUR, null)).ok).toBe(true);
    const c = await caseOf(second);
    expect(c.status).toBe("with-panel");
    expect(c.sentToPanelAt).toBe(new Date(after + 2 * HOUR).toISOString());
  });

  it("lets only the panel vote, and shows nobody which way until it rules", async () => {
    expect((await voteFor(db, null, "ana", SEASON, second, "struck", after + 3 * HOUR, null)).ok).toBe(false);
    expect((await voteFor(db, null, "xi", SEASON, second, "struck", after + 3 * HOUR, null)).ok).toBe(true);
    expect((await voteFor(db, null, "yan", SEASON, second, "stands", after + 3 * HOUR, null)).ok).toBe(true);

    const xi = (await bunkerBoardFor(db, "xi", SEASON, after)).cases.find((c) => c.id === second)!;
    expect(xi.canVote).toBe(true);
    expect(xi.myVote).toBe("struck");
    expect(xi.stage).toBe("With the panel. 2 of 3 have ruled.");
    const cas = (await bunkerBoardFor(db, "cas", SEASON, after)).cases.find((c) => c.id === second)!;
    expect(cas.myVote).toBeUndefined();
    expect(JSON.stringify(cas)).not.toMatch(/"voterId"/);
  });

  it("rules the moment the last of the panel votes, strikes the entry, and gives the request back", async () => {
    expect((await voteFor(db, null, "uma", SEASON, second, "struck", after + 4 * HOUR, null)).ok).toBe(true);
    const c = await caseOf(second);
    expect(c.status).toBe("settled");
    expect(c.verdict).toBe("struck");
    expect(c.upheld).toBe(true);
    expect((await entryOf("cas")).status).toBe("struck");
    const board = await bunkerBoardFor(db, "bo", SEASON, after);
    expect(board.cases.find((x) => x.id === second)!.stage).toBe("The panel ruled 2 to 1. The entry does not count.");
    // One spent on the first case, the upheld one back.
    expect(board.allowance?.left).toBe(2);
  });

  it("does not hear the same entry twice", async () => {
    const again = await askFor(db, "ana", SEASON, entryIdFor(instanceId, "zoe"), "colour", "", after + 5 * HOUR);
    expect(again.ok).toBe(false);
    expect(again.message).toMatch(/not heard twice/);
  });

  it("rules on the clock when the panel's day runs out, whoever has voted", async () => {
    const sentAt = after + 5 * HOUR;
    const id = "clock-case";
    const c: StoredCase = {
      id,
      seasonId: SEASON,
      entryId: entryIdFor(instanceId, "ana"),
      period: 1,
      raisedById: "cas",
      secondedById: "zoe",
      tribeId: "t2",
      ground: "twist",
      grounds: "",
      status: "with-panel",
      hostCall: "unclear",
      votes: [{ requestId: id, voterId: "xi", verdict: "stands", castAt: new Date(sentAt).toISOString() }],
      raisedAt: new Date(sentAt).toISOString(),
      backedAt: new Date(sentAt).toISOString(),
      sentToPanelAt: new Date(sentAt).toISOString(),
    };
    await db.doc(`${paths.season(SEASON)}/disputes/${id}`).set(c);
    expect(await settleDueCases(db, null, SEASON, sentAt + HOUR, null)).toEqual([]);
    expect(await settleDueCases(db, null, SEASON, sentAt + 24 * HOUR, null)).toEqual([id]);
    const ruled = await caseOf(id);
    expect(ruled.verdict).toBe("stands");
    expect(ruled.verdictLine).toBeTruthy();
    expect((await entryOf("ana")).status).toBe("scored");
  });

  it("puts the host's lines in the host channel, where both sides read them", async () => {
    const lines = await db.collection(chatPaths.lines(SEASON, roomId(SEASON, "host-channel"))).get();
    const bodies = lines.docs.map((d) => (d.data() as LineDoc).body);
    expect(bodies.some((b) => /no panel yet/.test(b))).toBe(true);
    expect(bodies.some((b) => /2 to 1/.test(b))).toBe(true);
    for (const b of bodies) expect(b).not.toMatch(/Xi|Yan|Uma/);
  });
});
