import { describe, expect, it } from "vitest";
import { defaultSetup, planSeason, type SeasonFormatId } from "@/modules/game-core";
import {
  CATALOGUE,
  FAR_HOURS,
  JUNIOR_APPROVED,
  JUNIOR_CHALLENGES,
  MAX_ARRIVALS,
  bankKm,
  beatsBanked,
  checkArrival,
  cleanJpeg,
  farTally,
  firstName,
  getChallenge,
  instanceFromPick,
  kmBetween,
  kmWords,
  photosGoneBy,
  pickChallenges,
  planAsDealt,
  readPlace,
  scoreEntry,
  settleWeek,
  stampEntry,
  strikeEntry,
  submitEntry,
  takeEntry,
  townPlace,
  type Entry,
  type FarArrival,
  type PickedChallenge,
} from "..";

const NEWCASTLE = { lat: -32.927, lng: 151.776 };
const OSLO = { lat: 59.911, lng: 10.753 };
const PERTH = { lat: -31.952, lng: 115.861 };

const OPENS = "2027-02-12T09:00:00.000Z";
const CLOSES = "2027-02-13T09:00:00.000Z";
const far = getChallenge("A104")!;
const HOUR = 3_600_000;

describe("how far", () => {
  it("measures the shortest way round the world", () => {
    expect(kmBetween(NEWCASTLE, NEWCASTLE)).toBe(0);
    // A quarter of the way round, and half.
    expect(kmBetween({ lat: 0, lng: 1 }, { lat: 0, lng: 91 })).toBeCloseTo(10_007.6, 0);
    expect(kmBetween({ lat: 0, lng: 1 }, { lat: 0, lng: -179 })).toBeCloseTo(20_015.1, 0);
    // Worked out separately, by the other formula for the same thing.
    expect(kmBetween(NEWCASTLE, PERTH)).toBeCloseTo(3355.8, 0);
    expect(kmBetween(NEWCASTLE, OSLO)).toBeCloseTo(15_888.5, 0);
  });

  it("goes the short way over the date line", () => {
    expect(kmBetween({ lat: -17, lng: 179.5 }, { lat: -17, lng: -179.5 })).toBeLessThan(110);
  });

  it("banks a tenth up close and whole kilometres from a hundred, and shows what it banked", () => {
    expect(bankKm(3.44)).toBe(3.4);
    expect(bankKm(99.96)).toBe(100);
    expect(bankKm(15_912.6)).toBe(15_913);
    expect(kmWords(3.4)).toBe("3.4 km");
    expect(kmWords(15_913)).toBe("15,913 km");
  });

  it("reads a position off a phone, and rounds it before anything else sees it", () => {
    expect(readPlace({ lat: -32.92712, lng: 151.77689, accuracy: 12 })).toEqual({ lat: -32.927, lng: 151.777 });
    for (const bad of [null, "x", {}, { lat: "1", lng: 2 }, { lat: NaN, lng: 2 }, { lat: 91, lng: 2 }, { lat: 1, lng: 181 }, { lat: 0, lng: 0 }, { lat: 1, lng: 2, accuracy: 90_000 }]) {
      expect(readPlace(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe("does a photo count", () => {
  const arrival = (over: Partial<FarArrival> = {}): FarArrival => ({
    opensAt: OPENS, closesAt: CLOSES, arrivedAt: "2027-02-12T20:00:00.000Z",
    place: OSLO, agreed: true, playerId: "mia", arrivals: 0, ...over,
  });

  it("takes one inside the 24 hours and not a moment after", () => {
    expect(checkArrival(arrival())).toBeNull();
    expect(checkArrival(arrival({ arrivedAt: CLOSES }))).toBeNull();
    expect(checkArrival(arrival({ arrivedAt: new Date(Date.parse(CLOSES) + 1).toISOString() }))).toBe("closed");
    expect(checkArrival(arrival({ arrivedAt: new Date(Date.parse(OPENS) - 1).toISOString() }))).toBe("not-yet-open");
    expect(checkArrival(arrival({ arrivedAt: "rubbish" }))).toBe("closed");
  });

  it("wants a position and a yes", () => {
    expect(checkArrival(arrival({ place: null }))).toBe("no-place");
    expect(checkArrival(arrival({ agreed: false }))).toBe("not-agreed");
  });

  it("lets one person help one player, as often as they like", () => {
    expect(checkArrival(arrival({ helpedAlready: "jonno" }))).toBe("used-elsewhere");
    expect(checkArrival(arrival({ helpedAlready: "mia" }))).toBeNull();
    expect(checkArrival(arrival({ arrivals: MAX_ARRIVALS }))).toBe("enough");
  });

  it("counts the longer of two, whichever came first", () => {
    expect(beatsBanked(null, 0)).toBe(true);
    expect(beatsBanked(3_370, 15_913)).toBe(true);
    expect(beatsBanked(15_913, 3_370)).toBe(false);
    expect(beatsBanked(3_370, 3_370)).toBe(false);
  });

  it("tells a stranger a first name and no more", () => {
    expect(firstName("  Mia Tran ")).toBe("Mia");
    expect(firstName(" ")).toBe("Your friend");
  });
});

describe("adding up the tribes", () => {
  const side = (tribeId: string, ids: string[]) => ids.map((id) => ({ id, tribeId }));
  const EVEN = [...side("ember", ["a1", "a2", "a3"]), ...side("tide", ["b1", "b2", "b3"])];
  const tally = (km: Record<string, number>, players = EVEN) => farTally({ players, km, tribeIds: ["ember", "tide"] });
  const total = (t: ReturnType<typeof tally>, id: string) => t.tribes.find((x) => x.tribeId === id)!.km;

  it("is the total kilometres, and the most wins", () => {
    const t = tally({ a1: 15_913, a2: 12.5, a3: 3.4, b1: 5_000, b2: 5_000, b3: 5_000 });
    expect(total(t, "ember")).toBe(15_928.9);
    expect(t.tribes[0]).toMatchObject({ tribeId: "ember", rank: 1 });
  });

  it("gives somebody with no photo nothing, and not somebody else's worst", () => {
    const t = tally({ a1: 9_000, a2: 9_000, a3: 9_000, b1: 10_000, b2: 10_000 });
    expect(total(t, "tide")).toBe(20_000);
    expect(t.tribes[0].tribeId).toBe("ember");
    expect(t.lines.find((l) => l.playerId === "b3")).toMatchObject({ km: null, counts: true });
  });

  it("counts both tribes on the size of the smaller one", () => {
    const uneven = [...side("ember", ["a1", "a2", "a3", "a4"]), ...side("tide", ["b1", "b2", "b3"])];
    const t = tally({ a1: 400, a2: 300, a3: 200, a4: 100, b1: 400, b2: 300, b3: 250 }, uneven);
    expect(t.best).toBe(3);
    expect(total(t, "ember")).toBe(900);
    expect(total(t, "tide")).toBe(950);
    expect(t.lines.filter((l) => !l.counts).map((l) => l.playerId)).toEqual(["a4"]);
  });

  it("reads everybody out once, a tribe at a time, and keeps the longest for last", () => {
    const t = tally({ a1: 10, a2: 900, b1: 50, b2: 8_000 });
    expect(t.lines.map((l) => l.playerId)).toEqual(["a3", "b3", "a1", "b1", "a2", "b2"]);
    // What has been read out by the end is the total.
    const sum = t.lines.filter((l) => l.counts && l.tribeId === "tide").reduce((n, l) => n + (l.km ?? 0), 0);
    expect(sum).toBe(total(t, "tide"));
  });

  it("copes with nobody sending anything", () => {
    expect(tally({}).tribes.map((x) => x.km)).toEqual([0, 0]);
  });

  it("is the same answer that decides who goes to council", () => {
    const pick: PickedChallenge = { periodIndex: 2, slot: 0, kind: "immunity", opensAt: OPENS, deadlineAt: CLOSES, awardsImmunity: false, perTribe: true, challengeId: "A104", rematch: false };
    const instance = instanceFromPick({ pick, seasonId: "s", challenge: far, inPlay: EVEN, merged: false });
    expect(instance.tribeOf).toMatchObject({ a1: "ember", b3: "tide" });
    const km: Record<string, number> = { a1: 4_000, a2: 4_000, a3: 4_000, b1: 5_500, b2: 5_500 };
    const entries = Object.entries(km).map(([playerId, score]) => {
      const { entry } = submitEntry({
        id: playerId, instance, playerId, source: "in-app-camera", submittedAt: OPENS,
        stamp: stampEntry({ seasonId: "s", instanceId: instance.id, playerId, takenAt: OPENS }),
      });
      return scoreEntry(entry as Entry, score);
    });
    const settle = (e: Entry[]) =>
      settleWeek({ played: [{ instance, challenge: far, entries: e }], players: EVEN, tribeAgainstTribe: true, seed: "s" });
    // b3 sent nothing. On the usual rule they'd be handed 4,000 and Tide would win.
    expect(settle(entries).losingTribeId).toBe("tide");
    expect(tally(km).tribes[0].tribeId).toBe("ember");
    // The bunker turns one down, and the kilometres go with it.
    expect(settle(entries.map((e) => (e.playerId === "a1" ? strikeEntry(e) : e))).losingTribeId).toBe("ember");
  });

  it("says on the entry what was checked, and that a phone can lie", () => {
    const pick: PickedChallenge = { periodIndex: 2, slot: 0, kind: "immunity", opensAt: OPENS, deadlineAt: CLOSES, awardsImmunity: false, perTribe: true, challengeId: "A104", rematch: false };
    const instance = instanceFromPick({ pick, seasonId: "s", challenge: far, inPlay: EVEN, merged: false });
    const { entry } = takeEntry({ instance, challenge: far, playerId: "a1", takenAt: OPENS, score: 15_913 });
    expect(entry?.autoChecks?.find((c) => c.name === "location")?.note).toMatch(/15,913 km.*lie/);
    expect(entry?.stamp.gps).toBeUndefined();
  });
});

describe("which seasons get it", () => {
  const draw = (formatId: SeasonFormatId, over: Partial<Parameters<typeof pickChallenges>[0]> = {}, startDate = "2027-02-01") => {
    const plan = planSeason(defaultSetup({ formatId, playerCount: 20, startDate, finalistCount: 3 }));
    const { picks } = pickChallenges({
      plan, packIds: ["around-town"], playerCount: 20, unit: plan.unit, photoConsentComplete: true, pairsPossible: true, seed: "s", ...over,
    });
    return { plan, picks, mine: picks.filter((p) => p.challengeId === "A104") };
  };
  const SEEDS = Array.from({ length: 30 }, (_, i) => `g${i}`);

  it("turns up in a long season, tribe against tribe, open for exactly a day", () => {
    const all = SEEDS.flatMap((seed) => draw("classic", { seed }).mine);
    expect(all.length).toBeGreaterThan(0);
    for (const p of all) {
      expect(p.perTribe).toBe(true);
      expect(p.kind).toBe("immunity");
      expect(Date.parse(p.deadlineAt) - Date.parse(p.opensAt)).toBe(FAR_HOURS * HOUR);
    }
  });

  it("never goes in the eight-night game, or after the merge", () => {
    for (const seed of SEEDS) {
      expect(draw("blitz", { seed }).mine).toEqual([]);
      const { plan, mine } = draw("classic", { seed });
      for (const p of mine) expect(p.periodIndex).toBeLessThan(plan.mergeAtPeriod);
    }
  });

  it("is left out of a first week too short to hold a day", () => {
    const { plan } = draw("classic");
    const first = plan.periods[0].challenges[0];
    expect(Date.parse(first.deadlineAt) - Date.parse(first.opensAt)).toBeLessThan(FAR_HOURS * HOUR);
    for (const seed of SEEDS) expect(draw("classic", { seed }).mine.map((p) => p.periodIndex)).not.toContain(1);
  });

  it("needs everybody's yes to photos, and never reaches a junior season", () => {
    for (const seed of SEEDS) {
      expect(draw("classic", { seed, photoConsentComplete: false }).mine).toEqual([]);
      expect(draw("classic", { seed, junior: true }).mine).toEqual([]);
    }
  });

  it("gives the whole season the deadline it is really running to", () => {
    const seed = SEEDS.find((s) => draw("classic", { seed: s }).mine.length > 0)!;
    const { plan, picks, mine } = draw("classic", { seed });
    const real = planAsDealt(plan, picks);
    const at = (p: typeof plan) => p.periods.find((x) => x.index === mine[0].periodIndex)!.challenges[mine[0].slot].deadlineAt;
    expect(at(real)).toBe(mine[0].deadlineAt);
    expect(at(real)).not.toBe(at(plan));
    expect(real.periods[4]).toEqual(plan.periods[4]);
  });

  it("says when the photos go: two weeks after the finale", () => {
    const { plan } = draw("classic");
    const lastCouncil = Date.parse(plan.periods.at(-2)!.council!.at);
    expect(Date.parse(photosGoneBy(plan, OPENS)) - lastCouncil).toBe(21 * 24 * HOUR);
  });
});

describe("the junior switch", () => {
  it("is off", () => expect(JUNIOR_APPROVED).toBe(false));

  it("keeps the junior version out of the catalogue and out of every draw", () => {
    const junior = JUNIOR_CHALLENGES[0];
    expect(junior.id).toBe("A104J");
    expect(getChallenge("A104J")).toBeUndefined();
    expect(CATALOGUE.some((c) => c.audience === "juniors")).toBe(false);
    const plan = planSeason(defaultSetup({ playerCount: 20, startDate: "2027-02-01", finalistCount: 3 }));
    // Even handed straight to the draw, in a junior season with the pack ticked.
    for (const isJunior of [true, false]) {
      const { picks } = pickChallenges({
        plan, packIds: ["junior"], playerCount: 20, unit: "week", photoConsentComplete: true, pairsPossible: true,
        seed: "s", junior: isJunior, catalogue: [junior],
      });
      expect(picks).toEqual([]);
    }
  });

  it("measures from a town and not from a child", () => {
    expect(townPlace({ lat: -32.927, lng: 151.776 })).toEqual({ lat: -32.9, lng: 151.8 });
  });
});

describe("taking the notes out of a photo", () => {
  const seg = (marker: number, body: number[]) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
  const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const image = [...seg(0xda, [1, 2]), 10, 20, 0xff, 0x00, 30, 0xff, 0xd0, 40];
  const jpeg = (...middle: number[][]) => new Uint8Array([0xff, 0xd8, ...middle.flat(), ...image, 0xff, 0xd9]);

  it("removes where it was taken, and anything written beside it or after it", () => {
    const header = seg(0xe0, text("JFIF"));
    const table = seg(0xdb, [5, 6, 7]);
    const dirty = jpeg(header, seg(0xe1, text("Exif GPS -32.927")), seg(0xfe, text("home")), seg(0xed, text("Newcastle")), table);
    const trailing = new Uint8Array([...dirty, ...text("GPS again")]);
    const clean = jpeg(header, table);
    expect(cleanJpeg(dirty)).toEqual(clean);
    expect(cleanJpeg(trailing)).toEqual(clean);
    expect(cleanJpeg(clean)).toEqual(clean);
  });

  it("turns down anything that isn't a photo", () => {
    for (const bad of [[], text("<script>"), [0xff, 0xd8], [0xff, 0xd8, 0xff, 0xd9], [0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1], [0xff, 0xd8, ...image]]) {
      expect(cleanJpeg(new Uint8Array(bad))).toBeNull();
    }
  });
});
