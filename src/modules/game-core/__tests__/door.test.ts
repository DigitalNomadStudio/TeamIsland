import { describe, expect, it } from "vitest";
import {
  HOURS_TO_PAY,
  HOURS_TO_TAKE_OFFER,
  cancelPick,
  closeDoor,
  declineInvite,
  freeSpots,
  goOnStandby,
  handPick,
  inviteMessage,
  joinView,
  leaveStandby,
  markPaid,
  markSent,
  moreTimeFor,
  moreTimeOnDoor,
  moreTimeToPay,
  openDoor,
  parseNames,
  personalInvite,
  setInviteTime,
  settle,
  spotsGone,
  standbyLine,
  takeSpot,
  timeLeft,
  type DoorAnswer,
  type DoorWorld,
} from "../door";
import { createInvite } from "../invites";
import { defaultSetup, evacuate } from "../lifecycle";
import type { InviteTime, PaymentMode } from "../types";

const NOW = Date.parse("2027-02-01T09:00:00.000Z");
const HOUR = 3_600_000;
const COUNCIL = "2027-02-20T09:00:00.000Z";
const at = (hours: number) => new Date(NOW + hours * HOUR).toISOString();

function season(over: { capacity?: number; time?: InviteTime; pay?: PaymentMode } = {}): DoorWorld {
  return {
    seasonId: "s",
    door: {
      ...createInvite(
        "s",
        defaultSetup({
          name: "Olympic",
          playerCount: over.capacity ?? 4,
          inviteTime: over.time ?? "48h",
          paymentMode: over.pay ?? "one-payment",
        }),
        "org",
        { code: "GRPCDE", now: new Date(NOW) },
      ),
      joinBy: COUNCIL,
    },
    players: [],
    handPicked: [],
    standby: [],
  };
}

/** Codes a test can read: AAAAA2, AAAAA3… */
function codes() {
  let n = 2;
  return () => `AAAAA${n++}`;
}

/** Make a change the way the server does, then put the door right. */
function did(answer: DoorAnswer, nowMs = NOW): DoorWorld {
  if (!answer.ok) throw new Error(answer.message);
  return settle(answer.world, nowMs).world;
}
const whyNot = (answer: DoorAnswer) => (answer.ok ? "it went through" : answer.message);
const who = (name: string) => ({ userId: name.toLowerCase(), displayName: name, photoConsent: true });
const open = (w: DoorWorld, nowMs = NOW) => did(openDoor(w, undefined, nowMs), nowMs);
const joins = (w: DoorWorld, name: string, nowMs = NOW, code = "GRPCDE") => did(takeSpot(w, code, who(name), nowMs), nowMs);
const left = (w: DoorWorld, nowMs = NOW) => w.door.capacity - spotsGone(w.door, nowMs);
const full = (over = {}) => ["Ana", "Ben", "Cal", "Dee"].reduce((w, n) => joins(w, n), open(season(over)));

describe("hand-picked invites", () => {
  it("takes names one a line or with commas", () => {
    expect(parseNames("Ash Donnelly\n Bo  Tran ,Cy\n\n")).toEqual(["Ash Donnelly", "Bo Tran", "Cy"]);
  });

  it("holds a spot for each person, with a code of their own", () => {
    const w = did(handPick(season(), ["Ash", "Bo"], codes(), NOW));
    expect(w.handPicked.map((h) => [h.name, h.code, h.status])).toEqual([
      ["Ash", "AAAAA2", "waiting"],
      ["Bo", "AAAAA3", "waiting"],
    ]);
    expect(freeSpots(w)).toBe(2);
    expect(left(w)).toBe(2);
  });

  it("will not hold more spots than there are, or the same name twice", () => {
    expect(whyNot(handPick(season(), ["A1", "B1", "C1", "D1", "E1"], codes(), NOW))).toMatch(/4 spots left/);
    const w = did(handPick(season(), ["Ash"], codes(), NOW));
    expect(whyNot(handPick(w, ["ash"], codes(), NOW))).toMatch(/already a ash/);
    expect(whyNot(handPick(season(), ["Ash", "Ash"], codes(), NOW))).toMatch(/already/);
  });

  it("starts the clock when the invite is sent, and a second send is only a nudge", () => {
    const picked = did(handPick(season({ time: "2h" }), ["Ash"], codes(), NOW));
    const sent = did(markSent(picked, "AAAAA2", NOW + HOUR), NOW + HOUR);
    expect(sent.handPicked[0].expiresAt).toBe(at(3));
    const again = did(markSent(sent, "AAAAA2", NOW + 2 * HOUR), NOW + 2 * HOUR);
    expect(again.handPicked[0].expiresAt).toBe(at(3));
  });

  it("lets go of the spot when the time runs out", () => {
    const sent = did(markSent(did(handPick(season({ time: "2h" }), ["Ash"], codes(), NOW)), "AAAAA2", NOW));
    expect(left(sent)).toBe(3);
    // A phone watching the counter sees it come back without the server saying so.
    expect(left(sent, NOW + 2 * HOUR)).toBe(4);
    expect(settle(sent, NOW + 2 * HOUR).world.handPicked[0].status).toBe("lapsed");
  });

  it("frees the spot at once on a no", () => {
    const w = did(declineInvite(did(handPick(season(), ["Ash"], codes(), NOW)), "AAAAA2"));
    expect(w.handPicked[0].status).toBe("declined");
    expect(freeSpots(w)).toBe(4);
  });

  it("lets the person in before the group link opens, and works once", () => {
    const w = joins(did(handPick(season(), ["Ash"], codes(), NOW)), "Ash", NOW, "AAAAA2");
    expect(w.players.map((p) => p.displayName)).toEqual(["Ash"]);
    expect(w.handPicked[0]).toMatchObject({ status: "in", playerId: "ash" });
    expect(freeSpots(w)).toBe(3);
    expect(whyNot(takeSpot(w, "AAAAA2", who("Zed"), NOW))).toMatch(/has been used/);
  });

  it("keeps the held spot even when every other one has gone", () => {
    let w = open(season());
    w = did(handPick(w, ["Ash"], codes(), NOW));
    for (const n of ["Ben", "Cal", "Dee"]) w = joins(w, n);
    expect(whyNot(takeSpot(w, "GRPCDE", who("Eli"), NOW))).toMatch(/full/);
    expect(joins(w, "Ash", NOW, "AAAAA2").players).toHaveLength(4);
  });

  it("can be cancelled, and the link is then no good", () => {
    const w = did(cancelPick(did(handPick(season(), ["Ash"], codes(), NOW)), "AAAAA2"));
    expect(freeSpots(w)).toBe(4);
    expect(whyNot(takeSpot(w, "AAAAA2", who("Ash"), NOW))).toMatch(/cancelled/);
  });

  it("gets more time, and comes back from lapsed only while there is a spot", () => {
    const sent = did(markSent(did(handPick(season({ time: "2h" }), ["Ash"], codes(), NOW)), "AAAAA2", NOW));
    expect(did(moreTimeFor(sent, "AAAAA2", NOW)).handPicked[0].expiresAt).toBe(at(4));

    const later = NOW + 3 * HOUR;
    let w = settle(sent, later).world;
    expect(did(moreTimeFor(w, "AAAAA2", later), later).handPicked[0]).toMatchObject({ status: "waiting", expiresAt: at(5) });
    w = open(w, later);
    for (const n of ["Ben", "Cal", "Dee", "Eli"]) w = joins(w, n, later);
    expect(whyNot(moreTimeFor(w, "AAAAA2", later))).toMatch(/taken since/);
  });

  it("carries nobody else's name on the link", () => {
    const w = joins(did(handPick(season(), ["Ash"], codes(), NOW)), "Ben", NOW, "AAAAA2");
    expect(JSON.stringify(personalInvite(w.door, w.handPicked[0]))).not.toContain("Ben");
  });
});

describe("the group link", () => {
  it("is shut until the organiser opens it, and its time starts then", () => {
    const w = season({ time: "24h" });
    expect(whyNot(takeSpot(w, "GRPCDE", who("Ana"), NOW))).toMatch(/not open yet/);
    const opened = open(w, NOW + 5 * HOUR);
    expect(opened.door.expiresAt).toBe(at(29));
    expect(joins(opened, "Ana", NOW + 6 * HOUR).players).toHaveLength(1);
  });

  it("puts unclaimed held spots back in the pool when it opens", () => {
    const w = open(did(handPick(season(), ["Ash", "Bo"], codes(), NOW)));
    expect(w.handPicked.map((h) => h.status)).toEqual(["lapsed", "lapsed"]);
    expect(left(w)).toBe(4);
  });

  it("lets a lapsed invite in through the group link, if there is room", () => {
    const w = open(did(handPick(season(), ["Ash"], codes(), NOW)));
    expect(joins(w, "Ash", NOW, "AAAAA2").players).toHaveLength(1);
  });

  it("marks a lapsed invite as in when the person comes in another way", () => {
    const w = joins(open(did(handPick(season(), ["Ash", "Bo"], codes(), NOW))), "Ash");
    expect(w.handPicked.map((h) => h.status)).toEqual(["in", "lapsed"]);
  });

  it("opens by itself at the time set, and holds end with it", () => {
    let w = did(handPick(season({ time: "week" }), ["Ash"], codes(), NOW));
    w = did(openDoor(w, at(10), NOW));
    expect(whyNot(takeSpot(w, "GRPCDE", who("Ben"), NOW))).toMatch(/not open yet/);
    expect(w.handPicked[0]).toMatchObject({ status: "waiting", expiresAt: at(10) });
    // Somebody picked after the date was set lapses with the rest.
    w = did(markSent(did(handPick(w, ["Bo"], () => "BBBBB2", NOW)), "BBBBB2", NOW));
    expect(w.handPicked[1].expiresAt).toBe(at(10));
    const then = NOW + 10 * HOUR;
    expect(left(w, then)).toBe(4);
    expect(joins(w, "Ben", then).players).toHaveLength(1);
  });

  it("will not open in the past or after the first council", () => {
    expect(whyNot(openDoor(season(), at(-1), NOW))).toMatch(/already gone/);
    expect(whyNot(openDoor(season(), "2027-03-01T00:00:00Z", NOW))).toMatch(/after the first council/);
    expect(whyNot(openDoor(season(), "soon", NOW))).toMatch(/Pick a day/);
  });

  it("leaves holds alone when it is closed and opened again", () => {
    let w = open(season());
    w = did(handPick(w, ["Ash"], codes(), NOW));
    w = open(did(closeDoor(w)));
    expect(w.handPicked[0].status).toBe("waiting");
  });

  it("never runs past the first council, however long it was given", () => {
    const late = Date.parse(COUNCIL) - HOUR;
    expect(open(season({ time: "week" }), late).door.expiresAt).toBe(COUNCIL);
    expect(open(season({ time: "until-full" })).door.expiresAt).toBe(COUNCIL);
  });

  it("takes more time, before or after it has run out", () => {
    const w = open(season({ time: "2h" }));
    expect(did(moreTimeOnDoor(w, NOW)).door.expiresAt).toBe(at(4));
    const late = NOW + 9 * HOUR;
    expect(whyNot(takeSpot(w, "GRPCDE", who("Ana"), late))).toMatch(/run out/);
    expect(joins(did(moreTimeOnDoor(w, late), late), "Ana", late).players).toHaveLength(1);
  });

  it("changes the time for what is sent next and nothing before it", () => {
    const sent = did(markSent(did(handPick(season(), ["Ash"], codes(), NOW)), "AAAAA2", NOW));
    const w = did(setInviteTime(sent, "2h"));
    expect(w.handPicked[0].expiresAt).toBe(at(48));
    expect(open(w).door.expiresAt).toBe(at(2));
  });

  it("lets the organiser take a spare spot without opening it to everybody", () => {
    const w = joins(season(), "Org");
    expect(w.players[0]).toMatchObject({ id: "org", role: "player" });
    expect(whyNot(takeSpot(w, "GRPCDE", who("Ana"), NOW))).toMatch(/not open yet/);
  });

  it("will not let a third offsider in on an offsider link", () => {
    let w = open(season());
    w = { ...w, door: { ...w.door, role: "offsider" } };
    w = joins(joins(w, "Ana"), "Ben");
    expect(whyNot(takeSpot(w, "GRPCDE", who("Cal"), NOW))).toMatch(/offsiders/);
  });
});

describe("standby", () => {
  it("queues in order and tells each person their place", () => {
    let w = did(goOnStandby(full(), who("Eli"), NOW));
    w = did(goOnStandby(w, who("Fay"), NOW + 1));
    expect(standbyLine(w.standby).map((s) => [s.displayName, s.place])).toEqual([["Eli", 1], ["Fay", 2]]);
  });

  it("offers a spot to the next in line the moment one comes up", () => {
    let w = did(goOnStandby(full(), who("Eli"), NOW));
    w = did(goOnStandby(w, who("Fay"), NOW + 1));
    w = { ...w, players: w.players.map((p) => (p.id === "cal" ? evacuate(p, 1) : p)) };
    const after = settle(w, NOW + HOUR);
    expect(after.offers.map((o) => o.displayName)).toEqual(["Eli"]);
    expect(after.world.standby.find((s) => s.userId === "eli")?.offerExpiresAt).toBe(at(1 + HOURS_TO_TAKE_OFFER));
    expect(after.world.standby.find((s) => s.userId === "fay")?.place).toBe(1);
    // The offered spot is spoken for, so nobody can slip in through the link.
    expect(whyNot(takeSpot(after.world, "GRPCDE", who("Zed"), NOW + HOUR))).toMatch(/full/);
    const joined = joins(after.world, "Eli", NOW + 2 * HOUR);
    expect(joined.players.find((p) => p.id === "eli")?.status).toBe("paid");
    expect(settle(joined, NOW + 2 * HOUR).offers).toEqual([]);
  });

  it("moves on to the next person on a no, and when an offer runs out", () => {
    let w = did(goOnStandby(full(), who("Eli"), NOW));
    w = did(goOnStandby(w, who("Fay"), NOW + 1));
    w = settle({ ...w, players: w.players.slice(1) }, NOW + HOUR).world;
    const passed = leaveStandby(w, "eli");
    expect(passed.ok && settle(passed.world, NOW + HOUR).offers.map((o) => o.userId)).toEqual(["fay"]);
    const missed = settle(w, NOW + (1 + HOURS_TO_TAKE_OFFER) * HOUR);
    expect(missed.offers.map((o) => o.userId)).toEqual(["fay"]);
    expect(missed.world.standby.find((s) => s.userId === "eli")?.status).toBe("missed");
  });

  it("offers a spot to somebody whose link ran out while there was still room", () => {
    const w = open(season({ time: "2h" }));
    const late = NOW + 3 * HOUR;
    const answer = goOnStandby(w, who("Ana"), late);
    expect(answer.ok && settle(answer.world, late).offers).toHaveLength(1);
  });

  it("waits for the group link to open, and stops while the door is shut", () => {
    const lapsed = goOnStandby(season(), who("Ash"), NOW);
    if (!lapsed.ok) throw new Error(lapsed.message);
    expect(settle(lapsed.world, NOW).offers).toEqual([]);
    const opened = openDoor(lapsed.world, undefined, NOW);
    expect(opened.ok && settle(opened.world, NOW).offers).toHaveLength(1);

    const shut = did(closeDoor(did(goOnStandby(full(), who("Eli"), NOW))));
    expect(settle({ ...shut, players: shut.players.slice(1) }, NOW).offers).toEqual([]);
    expect(whyNot(goOnStandby(shut, who("Fay"), NOW))).toMatch(/closed/);
  });

  it("ends at the first council", () => {
    const w = did(goOnStandby(full(), who("Eli"), NOW));
    const council = Date.parse(COUNCIL);
    const after = settle({ ...w, players: w.players.slice(1) }, council);
    expect(after.offers).toEqual([]);
    expect(after.world.standby[0].status).toBe("missed");
    expect(whyNot(goOnStandby(w, who("Fay"), council))).toMatch(/too late/);
  });

  it("holds spots for the line ahead of any new hand-picked invite", () => {
    let w = did(goOnStandby(season(), who("Eli"), NOW));
    expect(whyNot(handPick(w, ["A1", "B1", "C1", "D1"], codes(), NOW))).toMatch(/3 spots/);
    w = did(handPick(w, ["A1", "B1", "C1"], codes(), NOW));
    expect(freeSpots(w)).toBe(1);
  });
});

describe("48 hours to pay", () => {
  const payBy = NOW + HOURS_TO_PAY * HOUR;

  it("puts a clock on an unpaid spot and takes it off once they pay", () => {
    const w = joins(open(season({ pay: "pay-as-you-play" })), "Ana");
    expect(w.players[0]).toMatchObject({ status: "invited", paid: false, payBy: at(HOURS_TO_PAY) });
    const paid = did(markPaid(w, "ana")).players[0];
    expect(paid).toMatchObject({ status: "paid", paid: true });
    expect(paid.payBy).toBeUndefined();
  });

  it("does not put one on a spot the organiser has covered", () => {
    expect(joins(open(season()), "Ana").players[0].payBy).toBeUndefined();
  });

  it("gives the spot to the next in line, longest overdue first", () => {
    let w = open(season({ pay: "pay-as-you-play", time: "week" }));
    ["Ana", "Ben", "Cal", "Dee"].forEach((n, i) => (w = joins(w, n, NOW + i)));
    w = did(markPaid(w, "ana"));
    w = did(goOnStandby(w, who("Eli"), NOW + HOUR), NOW + HOUR);
    expect(settle(w, payBy - 1).released).toEqual([]);
    expect(w.door.nextDue).toBe(new Date(payBy + 1).toISOString());

    const after = settle(w, payBy + 10);
    expect(after.released.map((p) => p.id)).toEqual(["ben"]);
    expect(after.offers.map((o) => o.userId)).toEqual(["eli"]);
    expect(after.world.players.find((p) => p.id === "ben")?.status).toBe("withdrawn");
    expect(whyNot(markPaid(after.world, "ben"))).toMatch(/does not have a spot/);
  });

  it("leaves them be while nobody is waiting", () => {
    const w = joins(open(season({ pay: "pay-as-you-play" })), "Ana");
    expect(settle(w, payBy + HOUR).released).toEqual([]);
    expect(w.door.nextDue).toBeUndefined();
  });

  it("can be given longer", () => {
    const w = joins(open(season({ pay: "pay-as-you-play" })), "Ana");
    expect(did(moreTimeToPay(w, "ana", payBy)).players[0].payBy).toBe(at(2 * HOURS_TO_PAY));
  });

  it("lets somebody who lost their spot have another go", () => {
    let w = did(handPick(season({ pay: "pay-as-you-play", time: "week" }), ["Ana"], codes(), NOW));
    w = open(joins(w, "Ana", NOW, "AAAAA2"));
    w = { ...w, players: w.players.map((p) => ({ ...p, status: "withdrawn" as const })) };
    w = settle(w, NOW).world;
    expect(joins(w, "Ana", NOW, "AAAAA2").players).toHaveLength(1);
  });
});

describe("who cannot come in", () => {
  it("refuses a second spot, a name in use and a dropout", () => {
    const w = joins(open(season()), "Ana");
    expect(whyNot(takeSpot(w, "GRPCDE", who("Ana"), NOW))).toMatch(/already in/);
    expect(whyNot(takeSpot(w, "GRPCDE", { ...who("Zed"), displayName: "ANA" }, NOW))).toMatch(/already called/);
    const gone = { ...w, players: w.players.map((p) => evacuate(p, 1)) };
    expect(whyNot(takeSpot(gone, "GRPCDE", who("Ana"), NOW))).toMatch(/have left/);
    expect(whyNot(goOnStandby(gone, who("Ana"), NOW))).toMatch(/have left/);
  });

  it("shuts for good at the first council, held spot or not", () => {
    const w = did(handPick(season(), ["Ash"], codes(), NOW));
    const council = Date.parse(COUNCIL);
    expect(whyNot(takeSpot(w, "AAAAA2", who("Ash"), council))).toMatch(/too late/);
    expect(settle(w, council).world.handPicked[0].status).toBe("lapsed");
  });
});

describe("the join screen", () => {
  const view = (w: DoorWorld, name: string, code = "GRPCDE", nowMs = NOW) => {
    const picked = w.handPicked.find((h) => h.code === code);
    const userId = name.toLowerCase();
    return joinView(
      {
        personal: picked ? personalInvite(w.door, picked) : null,
        door: w.door,
        me: w.players.find((p) => p.id === userId) ?? null,
        standby: w.standby.find((s) => s.userId === userId) ?? null,
        userId,
      },
      nowMs,
    );
  };

  it("counts the spots down and shows the time left", () => {
    const w = joins(open(season({ time: "2h" })), "Ana");
    expect(view(w, "Ben")).toEqual({ kind: "open", left: 3, until: at(2), lapsed: false });
    expect(view(w, "Ana")).toEqual({ kind: "in" });
  });

  it("greets a hand-picked person by name", () => {
    const w = did(markSent(did(handPick(season({ time: "2h" }), ["Ash"], codes(), NOW)), "AAAAA2", NOW));
    expect(view(w, "Ash", "AAAAA2")).toEqual({ kind: "held", name: "Ash", until: at(2) });
    // Run out, and the group link is not open yet.
    expect(view(w, "Ash", "AAAAA2", NOW + 2 * HOUR)).toEqual({ kind: "not-yet", opensAt: undefined, lapsed: true });
  });

  it("offers standby to somebody who misses out, then shows their place and any offer", () => {
    expect(view(full(), "Eli")).toEqual({ kind: "missed-out", why: "full", lapsed: false });
    const w = did(goOnStandby(full(), who("Eli"), NOW));
    expect(view(w, "Eli")).toEqual({ kind: "standby", place: 1 });
    const offer = settle({ ...w, players: w.players.slice(1) }, NOW).world;
    expect(view(offer, "Eli")).toEqual({ kind: "offered", until: at(HOURS_TO_TAKE_OFFER) });
  });

  it("sends a used, cancelled or closed invite to a dead end", () => {
    const w = joins(did(handPick(season(), ["Ash"], codes(), NOW)), "Ash", NOW, "AAAAA2");
    expect(view(w, "Zed", "AAAAA2").kind).toBe("dead-end");
    expect(view(did(closeDoor(open(season()))), "Zed").kind).toBe("dead-end");
    expect(view(season(), "Zed", "GRPCDE", Date.parse(COUNCIL)).kind).toBe("dead-end");
  });

  it("lets the organiser straight in to a spare spot", () => {
    expect(view(season(), "Org")).toMatchObject({ kind: "open", left: 4 });
  });
});

describe("the words", () => {
  it("counts down in plain units, and in seconds for the last hour", () => {
    expect(timeLeft(at(52), NOW)).toBe("2 days 4 hours");
    expect(timeLeft(at(24), NOW)).toBe("1 day");
    expect(timeLeft(at(3.5), NOW)).toBe("3 hours 30 minutes");
    expect(timeLeft(new Date(NOW + 245_000).toISOString(), NOW)).toBe("4:05");
    expect(timeLeft(at(-1), NOW)).toBe("0:00");
  });

  it("writes the organiser a message with the link, the name and the time", () => {
    const link = "https://teamisland.com.au/join/AAAAA2";
    const words = inviteMessage({ name: "Ash", seasonName: "Olympic", link, time: "48h" });
    expect(words).toContain("Ash, I've saved you a spot in Olympic");
    expect(words).toContain("held for 48 hours");
    expect(words).toContain(link);
    expect(inviteMessage({ name: "Ash", seasonName: "Olympic", link, time: "until-full" })).not.toContain("held for");
  });
});
