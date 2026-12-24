/**
 * A whole test season against the local emulators, from the button that makes it to
 * the winner, moved along by nothing but Next.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run test-season.emulator
 */
import { describe, expect, it, vi } from "vitest";
import { takeSpot, type Player, type Season, type Tribe } from "@/modules/game-core";
import { everybodyIn, getChallenge, ladderFor, scoredTogether, type ChallengeInstance, type Entry } from "@/modules/challenge-engine";
import { isComputer, soloGo } from "@/modules/test-season";
import type { LiveCouncil } from "@/modules/voting";
import { getAdminDb } from "../admin";
import { enterFor, instanceEntries, seasonInstances } from "../challenges-server";
import { castVoteFor } from "../councils-server";
import { paths } from "../collections";
import { changeDoor } from "../door-server";
import { idolOfferFor, idolViewFor, openPuzzleFor, guessFor } from "../idols-server";
import { challengeNews, playingForWhat } from "../week-server";
import { codedLine, isFenced, isPastDeadline, rankDigs } from "@/modules/challenge-engine";
import type { IdolChance } from "@/modules/idols";
import { digFor, sayFromMap, treasureViewFor } from "../treasure-server";
import { makeTestSeason, nextInTestSeason, stopTestSeasonsFor, testSeasonStatusFor } from "../test-season-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const SEASONS = Number(process.env.TEST_SEASONS ?? 2);
const START = Date.parse("2026-12-23T03:00:00.000Z");
const MINUTE = 60_000;

const all = async <T>(path: string) => (await getAdminDb()!.collection(path).get()).docs.map((d) => d.data() as T);

describe.skipIf(!RUN)("a test season, start to finish", { timeout: 300_000 }, () => {
  it.concurrent.each(Array.from({ length: SEASONS }, (_, n) => n))("runs to a winner on Next alone (%i)", async (n) => {
    const db = getAdminDb()!;
    // Different people each time, because which friends they have goes by who they are.
    const [ipad, phone] = [`ipad-${n}`, `phone-${n}`];
    const refused = vi.spyOn(console, "error");
    let now = START;
    const made = await makeTestSeason(db, ipad, { name: "Ipad", photoConsent: true, startDate: "2026-12-28" }, now);
    expect(made.message).toBeUndefined();
    const id = made.seasonId!;
    const status = (who: string) => testSeasonStatusFor(db, null, null, who, id, now);
    const press = async (step: string) => nextInTestSeason(db, null, null, ipad, id, step, now);

    expect(await all<Player>(paths.players(id))).toHaveLength(13);
    expect((await status(ipad))?.now).toContain(`/join/${made.code}`);
    expect(await status("stranger")).toBeNull();
    const joined = await changeDoor(db, null, id, now, (w) =>
      takeSpot(w, made.code!, { userId: phone, displayName: "Phone", photoConsent: true }, now),
    );
    expect(joined.ok).toBe(true);

    let presses = 0;
    let fenced = 0;
    const said: string[] = [];
    for (let turn = 0; turn < 160; turn++) {
      now += MINUTE;
      const at = (await status(ipad))!;
      expect(at.runs).toBe(true);
      expect((await status(phone))!.runs).toBe(false);
      const season = (await db.doc(paths.season(id)).get()).data() as Season;
      if (season.status === "complete") break;

      // The two people play too, but only on every other thing, so missing one is covered.
      if (turn % 2 === n % 2) {
        for (const i of await seasonInstances(db, id)) {
          const challenge = getChallenge(i.challengeId)!;
          if (challenge.format === "treasure-dig") {
            // Each digs where their tribe was last sent, and says something back.
            for (const who of [ipad, phone]) {
              const view = await treasureViewFor(db, who, id, i.id, now);
              if (view?.turn !== "dig") continue;
              const undug = Array.from({ length: view.columns * view.rows }, (_, s) => s).filter((s) => !view.holes.some((h) => h.square === s));
              const dug = await digFor(db, who, id, i.id, undug[0], now);
              expect(dug.ok).toBe(true);
              if (dug.ok && !dug.over) expect((await sayFromMap(db, null, who, id, i.id, undug[0], "2 north, 1 east", now)).ok).toBe(true);
            }
            continue;
          }
          if (challenge.format === "far-photo" || scoredTogether(challenge.format)) continue;
          for (const who of [ipad, phone]) {
            if (ladderFor(i, who)) await enterFor(db, who, id, i.id, soloGo(challenge, i, who)!, now);
          }
        }
        for (const c of await all<LiveCouncil>(paths.councils(id))) {
          for (const who of [ipad, phone]) {
            const pick = c.council.candidateIds.find((x) => x !== who && !c.council.immuneIds.includes(x));
            if (pick && c.council.status === "open") await castVoteFor(db, who, id, c.council.id, pick, now);
          }
        }
      }

      // Everything a quick-fire inside each tribe says to somebody is about their own tribe.
      const people = await all<Player>(paths.players(id));
      const camps = (await all<Tribe>(paths.tribes(id))).filter((t) => !t.exile && !t.merged);
      for (const i of (await seasonInstances(db, id)).filter(isFenced)) {
        const over = isPastDeadline(i, new Date(now).toISOString());
        const decided = over ? await challengeNews(db, { ...season, id }, i, now) : null;
        for (const who of [ipad, phone]) {
          const mine = i.tribeOf?.[who];
          if (!mine) continue;
          const others = people.filter((p) => i.tribeOf?.[p.id] && i.tribeOf[p.id] !== mine).map((p) => p.displayName);
          const other = camps.find((t) => t.id !== mine)!.name;
          const words = over
            ? JSON.stringify(decided?.news(who) ?? "")
            : JSON.stringify((await playingForWhat(db, { ...season, id }, i, who, now)) ?? "");
          for (const name of [...others, other]) expect(words).not.toMatch(new RegExp(`\\b${name}\\b`));
          fenced += words.length > 2 ? 1 : 0;
        }
      }
      // A person who wins the secret puzzle solves it, and nobody else is told anything.
      const offer = await idolOfferFor(db, id, now);
      if (offer && !isComputer(offer.playerId) && !offer.chance) {
        const other = offer.playerId === ipad ? phone : ipad;
        expect((await status(offer.playerId))!).toMatchObject({ yourTurn: true, href: expect.stringContaining("/challenges/") });
        // The two people are in different tribes, so the other one is not told who it is.
        expect((await status(other))!.waitingFor).toEqual(["one more player"]);
        expect(await openPuzzleFor(db, other, id, now)).toMatchObject({ stage: "nothing" });
        const open = await openPuzzleFor(db, offer.playerId, id, now);
        expect((await status(offer.playerId))!.href).toBe(`/season/${id}/idol`);
        expect(JSON.stringify(open)).not.toContain("seed");
        expect((await guessFor(db, offer.playerId, id, "no idea", now)).wrong).toBe(true);
        const { seed } = (await all<IdolChance>(paths.idols(id))).find((c) => c.period === offer.period)!;
        expect(await guessFor(db, offer.playerId, id, codedLine(seed).plain, now)).toMatchObject({ stage: "found", held: 1 });
        expect(await idolViewFor(db, other, id, now)).toMatchObject({ stage: "nothing" });
      }

      if (!at.next) {
        expect(at.now).toMatch(/being read/);
        continue;
      }
      said.push(`${at.now}  ->  ${at.next}`);
      expect(await press(at.step)).toEqual({ ok: true });
      // The same press again, from a thumb that bounced.
      expect((await press(at.step)).ok).toBe(false);
      presses += 1;
    }
    if (process.env.TEST_SEASON_SHOW) process.stdout.write(`${said.join("\n")}\n${presses} presses\n`);

    const season = (await db.doc(paths.season(id)).get()).data() as Season;
    const players = await all<Player>(paths.players(id));
    expect(season.status).toBe("complete");
    expect(season.merged).toBe(true);
    expect(season.exileChampionId).toBeTruthy();
    expect(players.filter((p) => p.status === "winner")).toHaveLength(1);
    expect(players.filter((p) => p.returnedAtPeriod)).toHaveLength(1);

    // The fence was up, and every tribe quick-fire's winner had their go at the puzzle.
    expect(fenced).toBeGreaterThan(0);
    const chances = await all<IdolChance>(paths.idols(id));
    expect(chances.length).toBeGreaterThan(0);
    const played = chances.filter((c) => c.playedAt);
    for (const c of played) {
      const at = (await all<LiveCouncil>(paths.councils(id))).find((x) => x.council.id === c.playedAt)!;
      expect(at.idols?.map((x) => x.playerId)).toContain(c.playerId);
      expect(at.outcome?.outIds).not.toContain(c.playerId);
    }
    if (process.env.TEST_SEASON_SHOW) process.stdout.write(`${chances.length} puzzles, ${chances.filter((c) => c.result === "found").length} idols, ${played.length} played\n`);

    // The two people started in different tribes.
    const tribes = (await all<Tribe>(paths.tribes(id))).filter((t) => !t.merged && !t.exile);
    expect(tribes).toHaveLength(2);
    expect(tribes.map((t) => t.memberIds.filter((p) => !isComputer(p)).length)).toEqual([1, 1]);
    expect(tribes.map((t) => t.memberIds.length)).toEqual([7, 7]);

    // Both of the big tribe games were played before the merge.
    const dealt = (await all<ChallengeInstance>(paths.challenges(id))).filter((i) => i.kind === "immunity" && i.scope === "per-tribe");
    expect(dealt.map((i) => i.challengeId).sort()).toEqual(["A104", "A107"]);

    // Every computer player did every challenge it was in, both halves of the ones in two parts.
    for (const i of await all<ChallengeInstance>(paths.challenges(id))) {
      const challenge = getChallenge(i.challengeId)!;
      const entries = await instanceEntries(db, id, i.id);
      const inIt = everybodyIn(i).filter(isComputer);
      const done = entries.filter((e: Entry) => isComputer(e.playerId));
      if (challenge.format === "far-photo") expect(done.length).toBeGreaterThan(0);
      else if (challenge.format === "treasure-dig") {
        // Closed early by the tribe that found the lot, some may never have needed to.
        expect(done.length).toBeGreaterThan(inIt.length / 2);
        if (process.env.TEST_SEASON_SHOW) process.stdout.write(`Buried Treasure, week ${i.periodIndex}: ${JSON.stringify(rankDigs(i, entries))}, exile ${i.exilePlayerIds?.length ?? 0}\n`);
      }
      else expect(done.length, challenge.name).toBe(inIt.length);
      for (const e of done) {
        if (e.answer?.kind === "caption") expect(e.answer.text && e.answer.picks).toBeTruthy();
        if (e.answer?.kind === "said") expect(e.answer.said && e.answer.guesses).toBeTruthy();
      }
      // Nothing after the merge was opened for two tribes.
      if (i.periodIndex > season.plan.mergeAtPeriod) expect(i.scope).toBe("whole-game");
    }
    expect(refused).not.toHaveBeenCalled();
  });
});

describe.skipIf(!RUN)("stopping test seasons", { timeout: 60_000 }, () => {
  it("stops every one this person runs, and nothing else", async () => {
    const db = getAdminDb()!;
    const who = `stopper-${Date.now()}`;
    const make = async (uid: string) =>
      (await makeTestSeason(db, uid, { name: "Stopper", photoConsent: true, startDate: "2026-12-28" }, START)).seasonId!;
    const [waiting, running, real, theirs] = [await make(who), await make(who), await make(who), await make(`${who}-other`)];
    const season = async (id: string) => (await db.doc(paths.season(id)).get()).data() as Season;
    const step = async () => (await testSeasonStatusFor(db, null, null, who, running, START))!.step;
    expect(await nextInTestSeason(db, null, null, who, running, await step(), START + MINUTE)).toEqual({ ok: true });
    expect((await season(running)).status).toBe("running");
    // One that is not a test season is left alone.
    await db.doc(paths.season(real)).update({ testSeason: false, status: "running" });

    expect(await stopTestSeasonsFor(db, who, START + 2 * MINUTE)).toBe(2);
    expect((await season(waiting)).status).toBe("abandoned");
    expect((await season(running)).status).toBe("abandoned");
    expect((await season(real)).status).toBe("running");
    expect((await season(theirs)).status).toBe("inviting");
    expect((await db.doc(paths.invite((await season(running)).inviteCode!)).get()).data()).not.toHaveProperty("nextDue");

    const at = (await testSeasonStatusFor(db, null, null, who, running, START + 3 * MINUTE))!;
    expect(at).toMatchObject({ now: "This test season has been stopped", yourTurn: false });
    expect(at.next).toBeUndefined();
    expect((await nextInTestSeason(db, null, null, who, running, at.step, START + 3 * MINUTE)).ok).toBe(false);
    expect((await season(running)).status).toBe("abandoned");
    expect(await stopTestSeasonsFor(db, who, START + 4 * MINUTE)).toBe(0);
  });
});
