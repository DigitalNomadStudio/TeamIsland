import { describe, expect, it } from "vitest";
import {
  admit,
  bandanaName,
  chooseCaptains,
  convene,
  digIsOver,
  endDig,
  makePick,
  openShell,
  revealFacts,
  splitPool,
  startCheck,
  startSeason,
  stillDigging,
  tribeOf,
  tribesSet,
  whoseTurn,
  type Player,
  type Season,
  type SplitAnswer,
  type SplitWorld,
  type TribeSplitMode,
} from "@/modules/game-core";

const AT = "2027-02-22T09:00:00.000Z";

function p(id: string, over: Partial<Player> = {}): Player {
  return {
    id, seasonId: "s", displayName: id[0].toUpperCase() + id.slice(1), role: "player", status: "paid",
    reputation: 0, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true, ...over,
  };
}

function seasonFor(mode: TribeSplitMode): Season {
  return {
    id: "s", organiserId: "org", status: "inviting", merged: false, createdAt: AT, updatedAt: AT,
    setup: { tribeSplit: mode, hostId: "vela", name: "Test Island" },
    plan: { periods: [{ index: 1, label: "Week 1", challenges: [], notes: [], playersRemaining: 5,
      council: { at: "2027-03-03T09:00:00.000Z", eliminations: 1, losingTribeOnly: true } }] },
  } as unknown as Season;
}

const roster = () => [
  p("ana"), p("ben"), p("cal"), p("dee"), p("eli"), p("fay"),
  p("gus", { status: "invited", paid: false }),
  p("ivy", { role: "offsider" }),
];

/** Apply a change to the world, the way the server writes it. */
function apply(world: SplitWorld, answer: SplitAnswer): SplitWorld {
  if (!answer.ok) throw new Error(answer.message);
  return {
    season: answer.season,
    players: world.players.map((x) => answer.players.find((c) => c.id === x.id) ?? x),
    tribes: answer.tribes,
    deal: answer.deal ?? world.deal,
  };
}

const start = (mode: TribeSplitMode) => {
  const world: SplitWorld = { season: seasonFor(mode), players: roster(), tribes: [] };
  return { world, answer: startSeason(world, AT) };
};

describe("starting the season", () => {
  it("shares out the paid players only, never an offsider or somebody who has not paid", () => {
    expect(splitPool(roster()).map((x) => x.id)).toEqual(["ana", "ben", "cal", "dee", "eli", "fay"]);
  });

  it("needs four paid players, two a tribe", () => {
    const few = [p("ana"), p("ben"), p("cal"), p("dee", { paid: false, status: "invited" })];
    const check = startCheck(seasonFor("random"), few);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.message).toMatch(/At least 4/);
    expect(startCheck(seasonFor("random"), roster())).toMatchObject({ ok: true, pool: 6, unpaid: 1 });
  });

  it("starts once and only once", () => {
    const { world, answer } = start("random");
    const after = apply(world, answer);
    expect(after.season.status).toBe("running");
    expect(startSeason(after, AT).ok).toBe(false);
  });

  it.each(["random", "ai-balanced"] as const)("a %s split lands at once and goes straight to the reveal", (mode) => {
    const { world, answer } = start(mode);
    expect(answer.ok).toBe(true);
    if (!answer.ok) return;
    expect(answer.revealed).toBe(true);
    expect(answer.season.split).toMatchObject({ mode, stage: "revealed", revealedAt: AT });
    const after = apply(world, answer);
    expect(after.tribes.map((t) => t.memberIds.length)).toEqual([3, 3]);
    for (const id of ["ana", "ben", "cal", "dee", "eli", "fay"]) {
      const player = after.players.find((x) => x.id === id)!;
      expect(player.status).toBe("in");
      expect(tribeOf(after.tribes, id)?.id).toBe(player.tribeId);
    }
    // Gus has not paid and Ivy runs the season: neither is in a tribe.
    expect(after.players.find((x) => x.id === "gus")!.tribeId).toBeUndefined();
    expect(after.players.find((x) => x.id === "ivy")!.tribeId).toBeUndefined();
    expect(tribesSet(after.season)).toBe(true);
  });

  it("replays the same random split for the same season", () => {
    const one = start("random").answer;
    const two = start("random").answer;
    expect(one.ok && two.ok && one.tribes).toEqual(two.ok && two.tribes);
  });

  it("names the tribes and their bandanas", () => {
    const { answer } = start("random");
    if (!answer.ok) throw new Error();
    expect(answer.tribes.map((t) => t.name)).toEqual(["Ember", "Tide"]);
    expect(answer.tribes.map((t) => bandanaName(t.colour))).toEqual(["orange", "blue"]);
  });
});

describe("captains pick their teams", () => {
  const picking = () => {
    const { world, answer } = start("by-challenge");
    const started = apply(world, answer);
    return apply(started, chooseCaptains(started, ["cal", "eli"], AT));
  };

  it("waits on the first challenge for its captains, with two empty tribes", () => {
    const { world, answer } = start("by-challenge");
    expect(answer.ok && answer.revealed).toBe(false);
    const after = apply(world, answer);
    expect(after.season.split?.stage).toBe("captains");
    expect(after.tribes.every((t) => t.memberIds.length === 0)).toBe(true);
    expect(tribesSet(after.season)).toBe(false);
  });

  it("refuses the same captain twice, or somebody who is not in the pool", () => {
    const { world, answer } = start("by-challenge");
    const after = apply(world, answer);
    expect(chooseCaptains(after, ["cal", "cal"], AT).ok).toBe(false);
    expect(chooseCaptains(after, ["cal", "gus"], AT).ok).toBe(false);
    expect(chooseCaptains(after, ["cal"], AT).ok).toBe(false);
  });

  it("gives each captain a tribe, and the challenge winner the first pick", () => {
    const world = picking();
    expect(world.season.split?.stage).toBe("picking");
    expect(tribeOf(world.tribes, "cal")?.name).toBe("Ember");
    expect(tribeOf(world.tribes, "eli")?.name).toBe("Tide");
    expect(whoseTurn(world.season, world.tribes)?.captainId).toBe("cal");
  });

  it("takes turns, one player at a time", () => {
    let world = picking();
    world = apply(world, makePick(world, { by: "cal", playerId: "ana", runsSeason: false }, AT));
    expect(whoseTurn(world.season, world.tribes)?.captainId).toBe("eli");
    world = apply(world, makePick(world, { by: "eli", playerId: "ben", runsSeason: false }, AT));
    expect(whoseTurn(world.season, world.tribes)?.captainId).toBe("cal");
    expect(world.season.split?.picks.map((x) => x.playerId)).toEqual(["ana", "ben"]);
  });

  it("refuses a pick out of turn, and a player already picked", () => {
    let world = picking();
    const early = makePick(world, { by: "eli", playerId: "ana", runsSeason: false }, AT);
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.message).toBe("It is Cal's pick.");
    world = apply(world, makePick(world, { by: "cal", playerId: "ana", runsSeason: false }, AT));
    expect(makePick(world, { by: "eli", playerId: "ana", runsSeason: false }, AT).ok).toBe(false);
    expect(makePick(world, { by: "eli", playerId: "gus", runsSeason: false }, AT).ok).toBe(false);
  });

  it("lets whoever runs the season pick for a captain who has gone quiet", () => {
    const world = picking();
    const answer = makePick(world, { by: "org", playerId: "dee", runsSeason: true }, AT);
    expect(answer.ok).toBe(true);
    const after = apply(world, answer);
    expect(tribeOf(after.tribes, "dee")?.id).toBe(tribeOf(after.tribes, "cal")?.id);
  });

  it("reveals the tribes with the last pick, and not before", () => {
    let world = picking();
    const order = [["cal", "ana"], ["eli", "ben"], ["cal", "dee"]];
    for (const [by, playerId] of order) {
      const answer = makePick(world, { by, playerId, runsSeason: false }, AT);
      expect(answer.ok && answer.revealed).toBe(false);
      world = apply(world, answer);
    }
    const last = makePick(world, { by: "eli", playerId: "fay", runsSeason: false }, AT);
    expect(last.ok && last.revealed).toBe(true);
    world = apply(world, last);
    expect(world.season.split).toMatchObject({ stage: "revealed", revealedAt: AT });
    expect(world.tribes.map((t) => t.memberIds)).toEqual([["cal", "ana", "dee"], ["eli", "ben", "fay"]]);
    expect(world.players.filter((x) => x.status === "in")).toHaveLength(6);
    expect(makePick(world, { by: "cal", playerId: "gus", runsSeason: false }, AT).ok).toBe(false);
  });

  it("holds late entry until the pick is done", () => {
    const world = picking();
    const late = admit({ season: world.season, players: world.players, tribes: world.tribes, playerId: "ana", nowMs: Date.parse(AT) });
    expect(late.ok).toBe(false);
    if (!late.ok) expect(late.message).toMatch(/still being picked/);
  });
});

describe("the organiser picks the teams", () => {
  const waiting = () => {
    const { world, answer } = start("convener");
    return apply(world, answer);
  };

  it("waits on the organiser", () => {
    expect(waiting().season.split?.stage).toBe("convener");
  });

  it("will not reveal until everybody is placed and both tribes have somebody", () => {
    const world = waiting();
    const [ember, tide] = world.tribes.map((t) => t.id);
    const short = convene(world, { ana: ember, ben: ember }, AT);
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.message).toBe("4 players are not in a tribe yet.");
    const oneSided = convene(world, { ana: ember, ben: ember, cal: ember, dee: ember, eli: ember, fay: ember }, AT);
    expect(oneSided.ok).toBe(false);
    if (!oneSided.ok) expect(oneSided.message).toBe("Tide has nobody in it.");
    const stranger = convene(world, { ana: ember, ben: ember, cal: ember, dee: tide, eli: tide, fay: tide, gus: tide }, AT);
    expect(stranger.ok).toBe(false);
  });

  it("places everybody at once and reveals", () => {
    let world = waiting();
    const [ember, tide] = world.tribes.map((t) => t.id);
    const answer = convene(world, { ana: ember, ben: tide, cal: ember, dee: tide, eli: ember, fay: tide }, AT);
    expect(answer.ok && answer.revealed).toBe(true);
    world = apply(world, answer);
    expect(world.season.split?.stage).toBe("revealed");
    expect(tribeOf(world.tribes, "ben")?.name).toBe("Tide");
    expect(world.players.find((x) => x.id === "ben")).toMatchObject({ tribeId: tide, status: "in" });
  });
});

describe("what the host is handed at the reveal", () => {
  it("gives names, bandanas and members, and nothing about how it was decided", () => {
    const { world, answer } = start("random");
    const after = apply(world, answer);
    const facts = revealFacts(after.tribes, after.players);
    expect(Object.keys(facts)).toEqual(["Both tribe names", "Both bandana colours", "Who is in each"]);
    expect(facts["Both tribe names"]).toBe("Ember and Tide");
    expect(facts["Both bandana colours"]).toBe("Ember orange, Tide blue");
    expect(facts["Who is in each"]).toMatch(/^Ember: .+\. Tide: .+$/);
    expect(JSON.stringify(facts)).not.toMatch(/random|balanced|captain/i);
  });
});

describe("Shell Dig", () => {
  const dealt = () => {
    const { world, answer } = start("shell-dig");
    return apply(world, answer);
  };
  const ids = ["ana", "ben", "cal", "dee", "eli", "fay"];

  it("deals red and blue evenly, and gives nothing away to the phones", () => {
    const world = dealt();
    expect(world.tribes.map((t) => [t.name, bandanaName(t.colour), t.memberIds])).toEqual([["Ember", "red", []], ["Tide", "blue", []]]);
    expect(Object.keys(world.deal!).sort()).toEqual(ids);
    expect(Object.values(world.deal!).filter((t) => t === "tribe-1")).toHaveLength(3);
    expect(world.players.every((x) => !x.tribeId)).toBe(true);
    expect(JSON.stringify(world.season)).not.toContain("tribe-1");
    expect(tribesSet(world.season)).toBe(false);
  });

  it("waits for the last shell, then puts everybody where their bandana says", () => {
    let world = dealt();
    for (const id of ids.slice(0, 5)) world = apply(world, openShell(world, id, AT));
    // Twice is the same as once, and nobody without a shell can finish it.
    world = apply(world, openShell(world, "ana", AT));
    expect(openShell(world, "gus", AT).ok).toBe(false);
    expect(openShell(world, "ivy", AT).ok).toBe(false);
    expect(stillDigging(world.season, world.players).map((x) => x.id)).toEqual(["fay"]);
    const last = openShell(world, "fay", AT);
    expect(last.ok && last.revealed).toBe(true);
    const after = apply(world, last);
    for (const id of ids) expect(tribeOf(after.tribes, id)?.id).toBe(world.deal![id]);
    expect(openShell(after, "fay", AT).ok).toBe(false);
  });

  it("can end early, with a place for somebody who paid after the deal", () => {
    const world = dealt();
    const late = { ...world, players: world.players.map((x) => (x.id === "gus" ? p("gus") : x)) };
    const after = apply(late, endDig(late, AT));
    expect(after.tribes.map((t) => t.memberIds.length).sort()).toEqual([3, 4]);
    expect(after.players.find((x) => x.id === "gus")).toMatchObject({ status: "in" });
  });

  it("is over after a day, or when the first challenge opens", () => {
    const { season } = dealt();
    const from = Date.parse(AT);
    expect(digIsOver(season, from + 23 * 3_600_000)).toBe(false);
    expect(digIsOver(season, from + 24 * 3_600_000)).toBe(true);
    const plan = { ...season.plan, periods: [{ ...season.plan.periods[0], challenges: [{ opensAt: new Date(from + 7_200_000).toISOString() }] }] } as unknown as Season["plan"];
    expect(digIsOver({ ...season, plan }, from + 3_600_000)).toBe(false);
    expect(digIsOver({ ...season, plan }, from + 7_200_000)).toBe(true);
  });
});
