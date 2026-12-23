/**
 * A whole Traditional season of twenty, run on the island's clock against the local
 * database emulator: the real tick steps in the real order, a vote every week,
 * and Exile Island filling up, dividing, choosing, duelling and sending one
 * player back.
 *
 * Skipped unless the emulator is running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run exile.emulator
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  MERGED_TRIBE_ID,
  createSeason,
  defaultSetup,
  newPlayer,
  type Player,
  type Season,
  type Tribe,
} from "@/modules/game-core";
import { getChallenge, ladderFor, scoredTogether, takeEntry, type ChallengeFormat, type ChallengeInstance } from "@/modules/challenge-engine";
import { roomId } from "@/modules/messaging";
import type { ChatCase } from "@/modules/admin";
import type { LiveCouncil } from "@/modules/voting";
import { getAdminDb } from "../admin";
import { askFor } from "../bunker-server";
import { enterFor, openDueChallenges, seasonInstances } from "../challenges-server";
import { chatPaths, type LineDoc, type MemberDoc } from "../chat-docs";
import { decideCase, postMessage, reportLine, syncRooms } from "../chats-server";
import { paths } from "../collections";
import { castVoteFor, tickSeason } from "../councils-server";
import { exilePaths, type ExileMessageDoc, type ExileReturnDoc, type ExileWeekDoc } from "../exile-docs";
import { chooseTwistFor, sendExileMessageFor, settleExile } from "../exile-server";
import { exileViewFor } from "../exile-view";
import { makeCameraLink, takeContactPhoto } from "../far-server";
import { hostSeason } from "../host-server";
import { announceWeek } from "../week-server";
import type { PushMessage, PushSender } from "../notify-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const MIN = 60_000;
const HOUR = 60 * MIN;
const IDS = Array.from({ length: 20 }, (_, i) => `p${String(i + 1).padStart(2, "0")}`);
const S = `x-${Date.now()}`;
const HOST = roomId(S, "host-channel");
const ONE_ISLAND = roomId(S, "tribe", MERGED_TRIBE_ID);

const draft = createSeason(defaultSetup({ name: "Exile walk", startDate: "2027-02-01", hostId: "vela", formatId: "traditional" }), "org", { id: S });
const { plan } = draft;
const council = (period: number) => Date.parse(plan.periods[period - 1].council!.at);

describe.skipIf(!RUN)("a season of Exile Island on the clock", { timeout: 120_000 }, () => {
  const db = getAdminDb()!;
  const sent: { tokens: string[]; message: PushMessage }[] = [];
  const sender: PushSender = {
    async send(tokens, message) {
      sent.push({ tokens, message });
      return { delivered: tokens.length, deadTokens: [], errors: [] };
    },
  };

  const season = async () => (await db.doc(paths.season(S)).get()).data() as Season;
  const players = async () => (await db.collection(paths.players(S)).get()).docs.map((d) => d.data() as Player);
  const tribes = async () => (await db.collection(paths.tribes(S)).get()).docs.map((d) => d.data() as Tribe);
  const ids = async (status: Player["status"]) => (await players()).filter((p) => p.status === status).map((p) => p.id);
  const hostLines = async () =>
    (await db.collection(chatPaths.lines(S, HOST)).orderBy("sentAt").get()).docs.map((d) => d.data() as LineDoc);
  /** What the host has said in one tribe's own chat. */
  const heardIn = async (tribeId: string) =>
    (await db.collection(chatPaths.lines(S, `${S}:tribe:${tribeId}`)).orderBy("sentAt").get()).docs.flatMap((d) => (d.data() as LineDoc).headline ?? []);
  const week = async (p: number) => (await db.doc(exilePaths.week(S, p)).get()).data() as ExileWeekDoc | undefined;

  /** The clock, in the order the real one runs. */
  async function tick(now: number) {
    const { torchesOut } = await tickSeason(db, S, now);
    if (torchesOut.length > 0) await syncRooms(db, S, now);
    await hostSeason(db, null, S, now, null);
    await announceWeek(db, null, S, now);
    const did = await settleExile(db, sender, S, now);
    await openDueChallenges(db, S, now);
    return did;
  }

  /** Faraway Friends takes no typed score. Somebody sends a photo, further north each time. */
  async function photoComesBack(id: string, n: number, instanceId: string, now: number) {
    const link = await makeCameraLink(db, id, S, instanceId, { lat: -33, lng: 151 }, now);
    if (!link.ok) throw new Error(link.message);
    const photo = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 3, 1, n, 0xff, 0xd9]).toString("base64")}`;
    const got = await takeContactPhoto(db, link.token, { photo, place: { lat: n - 32, lng: 151 }, agreed: true, helper: `friend of ${id}` }, now);
    if (!got.ok) throw new Error(got.message);
  }

  /**
   * Some challenges are scored on everybody's answers, and the game rightly refuses a bare
   * score for one. Which challenges a season draws depends on its name, so this walk writes
   * the result itself for those, for Buried Treasure, which is dug, and for The Long Word, which needs a word.
   * `together.emulator` and `treasure.emulator` play them properly.
   */
  const noBareScore = (f: ChallengeFormat) => f === "treasure-dig" || f === "word-grid" || scoredTogether(f);
  async function plainResult(id: string, instance: ChallengeInstance, score: number, now: number) {
    const tribeId = (await players()).find((p) => p.id === id)?.tribeId;
    const challenge = getChallenge(instance.challengeId)!;
    const { entry, check } = takeEntry({ instance, challenge, playerId: id, tribeId, takenAt: new Date(now).toISOString(), score });
    if (!entry) throw new Error(`${instance.challengeId}: ${check.message}`);
    await db.doc(`${paths.entries(S)}/${entry.id}`).set(entry);
  }

  /** Everybody who can enter does. Later ids do better, so the results are known. */
  async function everybodyEnters(now: number, skip: (id: string, i: ChallengeInstance) => boolean = () => false) {
    for (const i of await seasonInstances(db, S)) {
      if (Date.parse(i.opensAt) > now || Date.parse(i.deadlineAt) < now) continue;
      const low = ["fastest", "closest", "headToHead", "fewest"].includes(getChallenge(i.challengeId)!.scoring);
      for (const [n, id] of IDS.entries()) {
        if (ladderFor(i, id) === null || skip(id, i)) continue;
        if (getChallenge(i.challengeId)!.format === "far-photo") await photoComesBack(id, n, i.id, now);
        else if (noBareScore(getChallenge(i.challengeId)!.format)) await plainResult(id, i, low ? 100 - n : n + 1, now);
        else {
          const got = await enterFor(db, id, S, i.id, { score: low ? 100 - n : n + 1 }, now);
          if (!got.ok && !got.message?.startsWith("You have had your go")) throw new Error(`${i.challengeId}: ${got.message}`);
        }
      }
    }
  }

  async function challenges(period: number, skip?: (id: string, i: ChallengeInstance) => boolean) {
    const p = (await season()).plan.periods[period - 1];
    for (const c of [...p.challenges].sort((a, b) => a.opensAt.localeCompare(b.opensAt))) {
      const now = Date.parse(c.opensAt) + MIN;
      await tick(now);
      await everybodyEnters(now, skip);
    }
  }

  /** Vote the same way in every council tonight, then let the clock read it out. */
  async function councilNight(period: number) {
    const start = council(period);
    await tick(start + MIN);
    const open = (await db.collection(paths.councils(S)).where("council.period", "==", period).get()).docs;
    for (const d of open) {
      const live = d.data() as LiveCouncil;
      // The lowest ids go first. Those on the block vote for somebody else.
      const out = [...live.council.voterIds].sort().slice(0, live.council.eliminations);
      for (const [i, voter] of live.council.voterIds.entries()) {
        const target = out[i % out.length] === voter ? out.find((o) => o !== voter) ?? live.council.voterIds.at(-1)! : out[i % out.length];
        await castVoteFor(db, voter, S, d.id, target, start + 2 * MIN);
      }
    }
    const did: string[] = [];
    for (let now = start + 3 * MIN; now < start + 3 * HOUR; now += 2 * MIN) {
      did.push(...(await tick(now)));
      const left = await db.collection(paths.councils(S)).where("council.status", "in", ["open", "revote"]).get();
      if (left.empty) {
        // The last torch is out. Give the night its moment, then once more to be sure.
        did.push(...(await tick(now + 3 * MIN)), ...(await tick(now + 5 * MIN)));
        break;
      }
    }
    return did;
  }

  beforeAll(async () => {
    await db.doc(paths.season(S)).set({ ...draft, status: "running" });
    for (const [i, id] of IDS.entries()) {
      await db.doc(paths.player(S, id)).set(
        newPlayer(S, `Player ${id}`, { id, status: "in", paid: true, photoConsent: true, reputation: 50, tribeId: i % 2 ? "tribe-2" : "tribe-1" }),
      );
      await db.doc(`users/${id}/devices/d`).set({ token: `tok-${id}` });
    }
    for (const [n, name] of [["tribe-1", "Ember"], ["tribe-2", "Tide"]]) {
      await db.doc(`${paths.tribes(S)}/${n}`).set({
        id: n, seasonId: S, name, colour: "#ff7417", merged: false,
        memberIds: IDS.filter((_, i) => (i % 2 ? "tribe-2" : "tribe-1") === n),
      });
    }
  });

  it("week one: the losing tribe goes to council, and the host has said so and who is safe", async () => {
    await challenges(1);
    // Every even id does better than the odd one before it, so Ember, the odd ones, loses.
    const big = plan.periods[0].challenges[0];
    await tick(Date.parse(big.deadlineAt) + MIN);
    const small = plan.periods[0].challenges[1];
    await tick(Date.parse(small.deadlineAt) + MIN);
    const said = (await hostLines()).map((l) => l.headline).filter(Boolean);
    // Everybody hears who is going. Who is safe is Ember's business, and the puzzle is Tide's.
    expect(said).toEqual(["Ember goes to council"]);
    expect(await heardIn("tribe-1")).toEqual(["Player p19 is safe"]);
    expect(await heardIn("tribe-2")).toEqual(["Player p20 gets the secret puzzle"]);
    // Looking again with nothing changed says nothing.
    await tick(Date.parse(small.deadlineAt) + 2 * HOUR);
    expect((await hostLines()).map((l) => l.headline).filter(Boolean)).toHaveLength(1);
    expect([...(await heardIn("tribe-1")), ...(await heardIn("tribe-2"))]).toHaveLength(2);

    expect(await councilNight(1)).toEqual([]);
    const docs = (await db.collection(paths.councils(S)).where("council.period", "==", 1).get()).docs.map((d) => d.data() as LiveCouncil);
    expect(docs).toHaveLength(1);
    expect(docs[0].council).toMatchObject({ tribeId: "tribe-1", immuneIds: ["p19"], eliminations: 2 });
    const out = await ids("exile");
    expect(out).toHaveLength(2);
    expect((await players()).filter((p) => out.includes(p.id)).every((p) => p.tribeId === "tribe-1")).toBe(true);
    expect((await season()).merged).toBe(false);
  });

  it("week two: Exile Island does the same challenge on a ladder of its own", async () => {
    await challenges(2);
    const [immunity] = (await seasonInstances(db, S)).filter((i) => i.periodIndex === 2 && i.kind === "immunity");
    const out = await ids("exile");
    expect([...(immunity.exilePlayerIds ?? [])].sort()).toEqual([...out].sort());
    expect(immunity.eligiblePlayerIds.some((id) => out.includes(id))).toBe(false);

    const view = await exileViewFor(db, out[0], S, Date.parse(immunity.deadlineAt) + MIN);
    expect(view.onExile).toBe(true);
    expect(view.ladder).toHaveLength(2);
    // The small game is on the Tuesday, and it counts here the same as the big one.
    expect(view.ladder![0]).toMatchObject({ rank: 1, wins: 1, total: 10, latest: 10 });
    const after = await exileViewFor(db, out[0], S, council(2) - HOUR);
    expect(after.ladder![0]).toMatchObject({ rank: 1, wins: 2, total: 20, latest: 20 });
    expect(view.tribes).toEqual([]);

    // The bunker is for the main game's ladder.
    const asked = await askFor(db, IDS[19], S, `${immunity.id}_${out[0]}`, "stamp", "", Date.parse(immunity.deadlineAt) + MIN);
    expect(asked).toMatchObject({ ok: false, message: expect.stringContaining("its own ladder") });
    await councilNight(2);
    await challenges(3);
    await councilNight(3);
    expect(await ids("exile")).toHaveLength(7);
  });

  it("week four: two tribes become one and Exile Island becomes two, on the one night", async () => {
    await challenges(4);
    const did = await councilNight(4);
    expect(did).toEqual(["merge"]);
    expect((await season()).merged).toBe(true);

    const all = await tribes();
    const one = all.find((t) => t.merged)!;
    expect(one.memberIds).toHaveLength(10);
    expect((await players()).filter((p) => p.status === "in").every((p) => p.tribeId === MERGED_TRIBE_ID)).toBe(true);
    const exile = all.filter((t) => t.exile);
    expect(exile.map((t) => t.memberIds.length)).toEqual([5, 5]);

    const line = (await hostLines()).at(-1)!;
    expect(line.body).toContain("One Island");
    for (const t of exile) expect(line.body).toContain(t.name);
    // The torch was heard first.
    expect((await hostLines()).at(-2)?.subject).toBeTruthy();

    // And the rooms moved with it: one new tribe chat, two Exile ones.
    const rooms = (await db.collection(chatPaths.members(S)).where("playerId", "==", exile[0].memberIds[0]).get()).docs.map((d) => d.data() as MemberDoc);
    expect(rooms.filter((r) => r.kind === "exile-tribe").map((r) => r.tribeId)).toEqual([exile[0].id]);
    expect((await postMessage(db, null, one.memberIds[0], S, ONE_ISLAND, "All one now", council(4) + 4 * HOUR)).ok).toBe(true);
  });

  it("week five: the winning Exile tribe's best player chooses, and the chats go quiet for an hour", async () => {
    await challenges(5, (_, i) => i.kind === "return-duel");
    const shared = plan.periods[4].challenges.filter((c) => c.kind !== "return-duel").map((c) => Date.parse(c.deadlineAt));
    const now = Math.max(...shared) + MIN;
    // The duel opens a day after the deadline, so the clock has already been past it.
    const { win } = (await week(5))!;
    expect(win).not.toBeNull();
    const chooser = win!.chooserId;
    expect((await tribes()).find((t) => t.id === win!.winnerTribeId)?.memberIds).toContain(chooser);
    expect(sent.filter((s) => s.message.key === "exile-week-5").map((s) => s.tokens)).toEqual([[`tok-${chooser}`]]);

    const other = (await ids("exile")).find((id) => id !== chooser)!;
    const inGame = (await ids("in"))[0];
    expect((await chooseTwistFor(db, other, S, 5, "quiet-hour", now)).ok).toBe(false);
    expect((await chooseTwistFor(db, inGame, S, 5, "quiet-hour", now)).ok).toBe(false);
    expect((await chooseTwistFor(db, chooser, S, 5, "quiet-hour", now)).ok).toBe(true);
    expect((await chooseTwistFor(db, chooser, S, 5, "calm", now)).ok).toBe(false);

    // Nobody in the main game is told anything: not the twist, not the duel.
    const seen = await exileViewFor(db, inGame, S, now);
    expect(seen.ok).toBe(true);
    expect([seen.twist, seen.duel, seen.lastDuel, seen.canSendMessage]).toEqual([undefined, undefined, undefined, undefined]);
    expect(JSON.stringify(seen)).not.toContain("Sea fog");

    const quiet = council(5) - 3 * HOUR;
    expect(await tick(quiet + MIN)).toContain("twist-5");
    expect((await hostLines()).at(-1)).toMatchObject({ headline: "Sea fog" });
    expect(await postMessage(db, null, inGame, S, ONE_ISLAND, "Who is it", quiet + 5 * MIN)).toMatchObject({
      ok: false, message: expect.stringContaining("Sea fog"),
    });
    // Exile Island chose it, and is not in it.
    expect((await postMessage(db, null, chooser, S, roomId(S, "exile"), "Heh", quiet + 5 * MIN)).ok).toBe(true);
    expect((await postMessage(db, null, inGame, S, ONE_ISLAND, "Back", quiet + HOUR)).ok).toBe(true);
  });

  it("week five: the duel is fought, and the winner walks back in after council", async () => {
    const i = (await seasonInstances(db, S)).find((x) => x.kind === "return-duel")!;
    const onExile = await ids("exile");
    expect([...i.eligiblePlayerIds].sort()).toEqual([...onExile].sort());
    const now = Date.parse(i.deadlineAt) - 30 * MIN;
    const inGame = (await ids("in"))[0];
    expect((await enterFor(db, inGame, S, i.id, { score: 5 }, now)).ok).toBe(false);
    await everybodyEnters(now);

    const mid = await exileViewFor(db, onExile[0], S, Date.parse(i.deadlineAt) + MIN);
    expect(mid.duel).toMatchObject({ state: "closed", entered: true });
    expect(mid.lastDuel).toBeUndefined();

    const did = await councilNight(5);
    expect(did).toEqual(["return-5"]);
    const record = (await db.doc(exilePaths.comeback(S, 5)).get()).data() as ExileReturnDoc;
    const winner = (await players()).find((p) => p.id === record.winnerId)!;
    // The best of them on every challenge, so on form and in the duel.
    expect(winner.id).toBe([...onExile].sort().at(-1));
    expect(winner).toMatchObject({ status: "in", tribeId: MERGED_TRIBE_ID, returnedAtPeriod: 5 });
    expect(winner.leftAtPeriod).toBeUndefined();

    const all = await tribes();
    expect(all.find((t) => t.merged)?.memberIds).toContain(winner.id);
    expect(all.filter((t) => t.exile).some((t) => t.memberIds.includes(winner.id))).toBe(false);
    expect(await ids("in")).toHaveLength(plan.periods[4].playersRemaining);
    // Exile Island has closed: the torches that went out tonight are the jury.
    expect(await ids("jury")).toHaveLength(plan.periods[4].council!.eliminations);
    expect((await hostLines()).at(-1)).toMatchObject({ headline: `${winner.displayName} is back in the game.` });

    const rooms = (await db.collection(chatPaths.members(S)).where("playerId", "==", winner.id).get()).docs.map((d) => (d.data() as MemberDoc).kind);
    expect(rooms).toContain("tribe");
    expect(rooms.some((k) => k === "exile" || k === "exile-tribe")).toBe(false);
  });

  it("reads out one anonymous message, and only one", async () => {
    const now = council(6) - 30 * HOUR;
    const [first, second] = await ids("exile");
    const inGame = (await ids("in"))[0];
    expect((await sendExileMessageFor(db, null, inGame, S, "Hello", now)).ok).toBe(false);
    expect((await sendExileMessageFor(db, null, first, S, "  ", now)).ok).toBe(false);
    expect((await sendExileMessageFor(db, null, first, S, "Watch the quiet one", now)).ok).toBe(true);
    expect((await sendExileMessageFor(db, null, second, S, "Me too", now + MIN)).ok).toBe(false);
    expect((await exileViewFor(db, second, S, now + MIN)).canSendMessage).toBe(false);

    const line = (await hostLines()).find((l) => l.exile)!;
    expect(line).toMatchObject({ authorId: "host", attributed: false, headline: "A message from Exile Island" });
    expect(line.body).toContain("“Watch the quiet one”");
    expect(JSON.stringify(line)).not.toContain(first);
    expect(JSON.stringify(line)).not.toContain(`Player ${first}`);

    // Reported: the case knows who wrote it, and the player who reported it is not told.
    const told = await reportLine(db, inGame, S, HOST, line.id, now + 2 * MIN);
    expect(told.ok).toBe(true);
    expect(told.message).not.toContain(first);
    const c = (await db.doc(chatPaths.case(S, `msg-${line.id}`)).get()).data() as ChatCase;
    expect(c.authorId).toBe(first);
  });

  it("week six: an early close moves the next deadline, and week seven opens with it", async () => {
    await challenges(6);
    await tick(council(6) - 20 * HOUR);
    const { win } = (await week(6))!;
    expect((await chooseTwistFor(db, win!.chooserId, S, 6, "early-close", council(6) - 20 * HOUR)).ok).toBe(true);
    await councilNight(6);
    const before = Date.parse(plan.periods[6].challenges[0].deadlineAt);
    await challenges(7);
    const i = (await seasonInstances(db, S)).find((x) => x.periodIndex === 7 && x.kind === "immunity")!;
    expect((before - Date.parse(i.deadlineAt)) / HOUR).toBe(24);
    expect((await week(6))?.saidAt).toBeTruthy();
    expect((await hostLines()).some((l) => l.headline === "Storm")).toBe(true);
  });

  it("holds a message the word list stops, and the host still says it unsigned if a person lets it go", async () => {
    const now = council(7) - 30 * HOUR;
    const [first] = await ids("exile");
    const words = "Nobody likes you, Ana";
    const answer = await sendExileMessageFor(db, null, first, S, words, now);
    expect(answer.ok).toBe(true);
    const record = (await db.doc(exilePaths.message(S, 7)).get()).data() as ExileMessageDoc;
    expect(record.held).toBe(true);
    expect((await hostLines()).some((l) => l.body.includes(words))).toBe(false);

    const reviewer = { uid: "staff", organiser: false, platform: true };
    expect((await decideCase(db, null, reviewer, S, `msg-${record.lineId}`, "no-action", now + MIN)).ok).toBe(true);
    const line = (await hostLines()).find((l) => l.id === record.lineId)!;
    expect(line).toMatchObject({ authorId: "host", attributed: false, exile: true });
    expect(JSON.stringify(line)).not.toContain(first);
  });

  it("ends with one champion, on Exile Island, and the numbers the plan promised", async () => {
    const did = await councilNight(7);
    expect(did.filter((d) => d === "champion")).toHaveLength(1);
    const { exileChampionId } = await season();
    const onExile = await ids("exile");
    expect(onExile).toContain(exileChampionId);
    const view = await exileViewFor(db, "org", S, council(7) + 4 * HOUR);
    expect(view.champion).toBe(`Player ${exileChampionId}`);
    expect(view.ladder![0].playerId).toBe(exileChampionId);
    expect(view.returned).toHaveLength(1);
    expect(onExile).toHaveLength(9);
    expect(await ids("jury")).toHaveLength(8);
    expect(await ids("in")).toHaveLength(3);
  });

  it("does nothing twice, however often the clock runs", async () => {
    const lines = (await hostLines()).length;
    const now = council(7) + 5 * HOUR;
    expect(await Promise.all([settleExile(db, sender, S, now), settleExile(db, sender, S, now)])).toEqual([[], []]);
    expect(await hostLines()).toHaveLength(lines);
  });
});
