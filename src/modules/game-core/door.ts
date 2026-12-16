/**
 * The door to a season: who gets a spot, in what order, and for how long it is
 * held. Les's calls, 16 December 2026:
 *
 * - Two ways in, used together or alone. Hand-picked invites first, each with a
 *   spot held, then a group link that is first in, best dressed.
 * - The organiser picks how long an invite lasts, from 2 hours to "until full".
 * - Somebody who misses out goes on standby, and the next in line is offered any
 *   spot that comes up before the first council.
 * - Under pay as you play an unpaid spot is held for 48 hours. After that it goes
 *   to the next in line. With nobody in line there is nobody to give it to, so
 *   the player keeps it until somebody is.
 *
 * Everything is pure: the door as it stands in, the door as it should be out.
 * `settle` runs after every change and whenever a clock runs out, so there is one
 * place that decides who the next spot belongs to. lib/firebase/door-server.ts
 * reads and writes it.
 */
import {
  MAX_NAME_LENGTH,
  canAddOffsider,
  doorState,
  joinCheck,
  remainingSeats,
  rosterFromPlayers,
  takenSeats,
  type Invite,
} from "./invites";
import { newPlayer } from "./lifecycle";
import type { InviteTime, Player } from "./types";

const HOUR = 3_600_000;

/** How long an unpaid spot is safe. Les's call, 16 December 2026. */
export const HOURS_TO_PAY = 48;

/**
 * How long somebody on standby has to take an offered spot. Not settled: a day
 * is a stand-in until Les picks. See the PRD's open questions.
 */
export const HOURS_TO_TAKE_OFFER = 24;

export const INVITE_TIMES: { id: InviteTime; name: string; hours: number | null }[] = [
  { id: "2h", name: "2 hours", hours: 2 },
  { id: "24h", name: "24 hours", hours: 24 },
  { id: "48h", name: "48 hours", hours: 48 },
  { id: "week", name: "A week", hours: 168 },
  { id: "until-full", name: "Until it's full", hours: null },
];

/** One person the organiser asked for by name, with a spot held for them. */
export interface HandPicked {
  code: string;
  name: string;
  /** in: they took it. lapsed: time ran out. cancelled: the organiser took it back. */
  status: "waiting" | "in" | "declined" | "lapsed" | "cancelled";
  createdAt: string;
  /** Their time starts when the organiser sends it, not when the name is typed. */
  sentAt?: string;
  expiresAt?: string;
  playerId?: string;
}

/** Somebody who wants in and is waiting for a spot to come up. */
export interface Standby {
  userId: string;
  displayName: string;
  photoConsent: boolean;
  joinedAt: string;
  /** passed: said no to the offer. missed: let it run out. left: took themselves off. */
  status: "waiting" | "offered" | "in" | "passed" | "missed" | "left";
  /** 1 is next. Only while waiting. */
  place?: number;
  offerExpiresAt?: string;
}

export interface DoorWorld {
  seasonId: string;
  /** The group link, which also carries the season's count of spots. */
  door: Invite;
  players: Player[];
  handPicked: HandPicked[];
  standby: Standby[];
}

export type DoorAnswer = { ok: true; world: DoorWorld; message: string } | { ok: false; message: string };

const no = (message: string): DoorAnswer => ({ ok: false, message });
const iso = (ms: number) => new Date(ms).toISOString();
const ms = (at: string) => Date.parse(at);
const past = (at: string | undefined, nowMs: number) => at !== undefined && ms(at) <= nowMs;

const TOO_LATE = "This season has held its first council, so it is too late to join. Catch the next one.";
const USED = "This invite has been used. Ask the organiser for one of your own.";
const CANCELLED = "The organiser has cancelled this invite.";
const LEFT = "You have left this season, so you cannot join it again.";

export function inviteTimeName(time: InviteTime | undefined): string {
  return INVITE_TIMES.find((t) => t.id === time)?.name ?? "Until it's full";
}

/** When something given this long from now runs out, never past the first council. */
function runsOut(
  door: Invite,
  hours: number | null,
  fromMs: number,
  caps: (string | undefined)[] = [],
): string | undefined {
  const ends = [...caps, door.joinBy].filter((at): at is string => at !== undefined).map(ms);
  if (hours !== null) ends.push(fromMs + hours * HOUR);
  return ends.length > 0 ? iso(Math.min(...ends)) : undefined;
}

const hoursOf = (door: Invite) => INVITE_TIMES.find((t) => t.id === door.inviteTime)?.hours ?? null;

/** A held spot lapses when the group link opens, so a date set for that caps it. */
const groupOpening = (door: Invite, nowMs: number) =>
  !door.closed && door.opensAt && ms(door.opensAt) > nowMs ? door.opensAt : undefined;

const holding = (world: DoorWorld) => world.handPicked.filter((h) => h.status === "waiting");
const offered = (world: DoorWorld) => world.standby.filter((s) => s.status === "offered");

/** Standby in the order they will be asked. */
export function standbyLine(standby: Standby[]): Standby[] {
  return standby
    .filter((s) => s.status === "waiting")
    .sort((a, b) => ms(a.joinedAt) - ms(b.joinedAt) || a.userId.localeCompare(b.userId));
}

/** Spots nobody has, is being held, or has been offered. */
export function freeSpots(world: DoorWorld): number {
  return Math.max(
    0,
    world.door.capacity - takenSeats(world.players) - holding(world).length - offered(world).length,
  );
}

/** Free spots once everybody on standby has had theirs. */
const freeAfterStandby = (world: DoorWorld) =>
  Math.max(0, freeSpots(world) - standbyLine(world.standby).length);

/** Took a spot under pay as you play and the 48 hours are up. */
export function overdue(player: Player, nowMs: number): boolean {
  return player.status === "invited" && !player.paid && past(player.payBy, nowMs);
}

export interface Settled {
  world: DoorWorld;
  /** Newly offered a spot: somebody should buzz their phone. */
  offers: Standby[];
  /** Lost an unpaid spot to the next in line. */
  released: Player[];
}

/**
 * Put the door right for this moment: let go of what has run out, offer what is
 * free to the next in line, and recount.
 */
export function settle(input: DoorWorld, nowMs: number): Settled {
  const shut = past(input.door.joinBy, nowMs);
  const world: DoorWorld = {
    ...input,
    handPicked: input.handPicked.map((h) =>
      h.status === "waiting" && (shut || past(h.expiresAt, nowMs)) ? { ...h, status: "lapsed" } : h,
    ),
    standby: input.standby.map((s) =>
      (s.status === "offered" && (shut || past(s.offerExpiresAt, nowMs))) || (s.status === "waiting" && shut)
        ? { ...s, status: "missed" }
        : s,
    ),
  };

  const offers: Standby[] = [];
  const released: Player[] = [];
  const state = doorState(world.door, nowMs);
  // Standby moves once the group link has opened, and stops while the organiser
  // has the door shut. A link that ran out of time is still an open season.
  if (state === "open" || state === "expired") {
    for (const next of standbyLine(world.standby)) {
      if (freeSpots(world) <= 0) {
        const owing = world.players
          .filter((p) => overdue(p, nowMs))
          .sort((a, b) => ms(a.payBy!) - ms(b.payBy!))[0];
        if (!owing) break;
        const out: Player = { ...owing, status: "withdrawn", payBy: undefined };
        released.push(out);
        world.players = world.players.map((p) => (p.id === out.id ? out : p));
      }
      if (freeSpots(world) <= 0) break;
      const offer: Standby = {
        ...next,
        status: "offered",
        offerExpiresAt: runsOut(world.door, HOURS_TO_TAKE_OFFER, nowMs),
      };
      offers.push(offer);
      world.standby = world.standby.map((s) => (s.userId === offer.userId ? offer : s));
    }
  }

  const line = standbyLine(world.standby);
  world.standby = world.standby.map((s) => ({
    ...s,
    place: s.status === "waiting" ? line.findIndex((l) => l.userId === s.userId) + 1 : undefined,
    offerExpiresAt: s.status === "offered" ? s.offerExpiresAt : undefined,
  }));
  world.door = recount(world, line.length, nowMs);
  return { world, offers, released };
}

/** The counts on the group link, which are all a stranger's phone can see. */
function recount(world: DoorWorld, waiting: number, nowMs: number): Invite {
  const ends = [...holding(world).map((h) => h.expiresAt), ...offered(world).map((s) => s.offerExpiresAt)];
  const timed = ends.filter((at): at is string => at !== undefined).sort((a, b) => ms(a) - ms(b));
  const due = [
    ...timed,
    // Only worth waking up for when somebody is waiting on the answer.
    ...(waiting > 0
      ? [
          world.door.joinBy,
          world.door.opensAt,
          ...world.players.filter((p) => p.status === "invited" && !p.paid).map((p) => p.payBy),
        ]
      : []),
  ].filter((at): at is string => at !== undefined && ms(at) > nowMs);
  return {
    ...world.door,
    // Holds with no clock on them count as gone until somebody changes them.
    seatsTaken: takenSeats(world.players) + (ends.length - timed.length),
    heldUntil: timed,
    standbyWaiting: waiting,
    nextDue: due.sort((a, b) => ms(a) - ms(b))[0],
  };
}

/** What somebody opening a hand-picked invite may see: theirs, and the way to the group link. */
export function personalInvite(door: Invite, picked: HandPicked): Invite {
  return {
    code: picked.code,
    kind: "hand-picked",
    seasonId: door.seasonId,
    seasonName: door.seasonName,
    organiserId: door.organiserId,
    role: "player",
    capacity: door.capacity,
    paymentMode: door.paymentMode,
    createdAt: picked.createdAt,
    expiresAt: picked.expiresAt,
    joinBy: door.joinBy,
    closed: false,
    seatsTaken: 0,
    forName: picked.name,
    holdStatus: picked.status,
    groupCode: door.code,
  };
}

// What the organiser does -----------------------------------------------------

/** Ask for people by name. One a line, or separated by commas. */
export function parseNames(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((n) => n.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

export function handPick(world: DoorWorld, names: string[], makeCode: () => string, nowMs: number): DoorAnswer {
  if (past(world.door.joinBy, nowMs)) {
    return no("The first council has been held, so it is too late to invite anybody.");
  }
  if (names.length === 0) return no("Type at least one name.");
  const used = new Set([
    ...rosterFromPlayers(world.players).names,
    ...holding(world).map((h) => h.name.toLowerCase()),
  ]);
  for (const name of names) {
    if (name.length < 2) return no(`"${name}" is a bit short for a name.`);
    if (name.length > MAX_NAME_LENGTH) return no(`Keep each name to ${MAX_NAME_LENGTH} characters.`);
    if (used.has(name.toLowerCase())) return no(`There is already a ${name}. Add a surname or a nickname.`);
    used.add(name.toLowerCase());
  }
  // The people on standby were here first.
  const free = freeAfterStandby(world);
  if (names.length > free) {
    return no(
      free === 0
        ? "Every spot is gone or being held, so there is nothing left to hold."
        : `You picked ${names.length} and there ${free === 1 ? "is 1 spot" : `are ${free} spots`} left to hold.`,
    );
  }
  const taken = new Set([world.door.code, ...world.handPicked.map((h) => h.code)]);
  const picked = names.map((name): HandPicked => {
    let code = makeCode();
    while (taken.has(code)) code = makeCode();
    taken.add(code);
    return {
      code,
      name,
      status: "waiting",
      createdAt: iso(nowMs),
      expiresAt: runsOut(world.door, null, nowMs, [groupOpening(world.door, nowMs)]),
    };
  });
  return {
    ok: true,
    world: { ...world, handPicked: [...world.handPicked, ...picked] },
    message:
      names.length === 1
        ? `A spot is held for ${names[0]}. Now send the invite.`
        : `${names.length} spots held. Now send each invite.`,
  };
}

function changePicked(
  world: DoorWorld,
  code: string,
  change: (h: HandPicked) => HandPicked | string,
  message: (h: HandPicked) => string,
): DoorAnswer {
  const found = world.handPicked.find((h) => h.code === code);
  if (!found) return no("That invite is not there.");
  const next = change(found);
  if (typeof next === "string") return no(next);
  return {
    ok: true,
    world: { ...world, handPicked: world.handPicked.map((h) => (h.code === code ? next : h)) },
    message: message(next),
  };
}

const FINISHED = "That invite is finished with.";

/** The invite has gone out, so its time starts. Sending it again is a nudge, not more time. */
export function markSent(world: DoorWorld, code: string, nowMs: number): DoorAnswer {
  return changePicked(
    world,
    code,
    (h) => {
      if (h.status !== "waiting") return FINISHED;
      if (h.sentAt) return h;
      return {
        ...h,
        sentAt: iso(nowMs),
        expiresAt: runsOut(world.door, hoursOf(world.door), nowMs, [groupOpening(world.door, nowMs)]),
      };
    },
    (h) => `Sent to ${h.name}.`,
  );
}

/** More time on a hand-picked invite. One that has lapsed comes back if there is still a spot for it. */
export function moreTimeFor(world: DoorWorld, code: string, nowMs: number): DoorAnswer {
  return changePicked(
    world,
    code,
    (h) => {
      if (h.status !== "waiting" && h.status !== "lapsed") return FINISHED;
      if (past(world.door.joinBy, nowMs)) return "The first council has been held, so the door is shut for good.";
      if (h.status === "lapsed" && freeAfterStandby(world) <= 0) return `${h.name}'s spot has been taken since.`;
      const from = Math.max(nowMs, h.expiresAt ? ms(h.expiresAt) : nowMs);
      return {
        ...h,
        status: "waiting",
        expiresAt: runsOut(world.door, hoursOf(world.door), from, [groupOpening(world.door, nowMs)]),
      };
    },
    (h) => `${h.name} has more time.`,
  );
}

export function cancelPick(world: DoorWorld, code: string): DoorAnswer {
  return changePicked(
    world,
    code,
    (h) => (h.status === "waiting" ? { ...h, status: "cancelled" } : FINISHED),
    (h) => `${h.name}'s invite is cancelled and the spot is free.`,
  );
}

/**
 * Open the group link, now or at a time. Held spots nobody has claimed by then go
 * back in the pool.
 */
export function openDoor(world: DoorWorld, at: string | undefined, nowMs: number): DoorAnswer {
  if (past(world.door.joinBy, nowMs)) return no("The first council has been held, so the door is shut for good.");
  if (at !== undefined) {
    if (Number.isNaN(ms(at))) return no("Pick a day and a time.");
    if (ms(at) <= nowMs) return no("That time has already gone. Pick a later one.");
    if (world.door.joinBy && ms(at) >= ms(world.door.joinBy)) {
      return no("That is after the first council, when the door shuts for good. Pick an earlier time.");
    }
  }
  // Opening up again after a close is not the first opening, so holds stand.
  const reopening = !world.door.inviteTime || past(world.door.opensAt, nowMs);
  const opensAt = iso(at === undefined ? nowMs : ms(at));
  return {
    ok: true,
    world: {
      ...world,
      door: {
        ...world.door,
        closed: false,
        opensAt,
        expiresAt: runsOut(world.door, hoursOf(world.door), ms(opensAt)),
      },
      handPicked: reopening
        ? world.handPicked
        : world.handPicked.map((h) =>
            h.status === "waiting" && (!h.expiresAt || ms(h.expiresAt) > ms(opensAt))
              ? { ...h, expiresAt: opensAt }
              : h,
          ),
    },
    message: at === undefined ? "The group link is open." : "The group link is set to open.",
  };
}

export function closeDoor(world: DoorWorld): DoorAnswer {
  return {
    ok: true,
    world: { ...world, door: { ...world.door, closed: true } },
    message: "The group link is closed.",
  };
}

/** Add another lot of the chosen time to the group link. */
export function moreTimeOnDoor(world: DoorWorld, nowMs: number): DoorAnswer {
  if (past(world.door.joinBy, nowMs)) return no("The first council has been held, so the door is shut for good.");
  const from = Math.max(nowMs, world.door.expiresAt ? ms(world.door.expiresAt) : nowMs);
  return {
    ok: true,
    world: { ...world, door: { ...world.door, expiresAt: runsOut(world.door, hoursOf(world.door), from) } },
    message: "The group link has more time.",
  };
}

/** For invites from here on. Anything already sent keeps the time it went out with. */
export function setInviteTime(world: DoorWorld, time: InviteTime): DoorAnswer {
  if (!INVITE_TIMES.some((t) => t.id === time)) return no("Pick one of the times on the list.");
  return { ok: true, world: { ...world, door: { ...world.door, inviteTime: time } }, message: "Saved." };
}

function withPlayer(world: DoorWorld, player: Player, message: string): DoorAnswer & { ok: true } {
  const there = world.players.some((p) => p.id === player.id);
  return {
    ok: true,
    world: {
      ...world,
      players: there ? world.players.map((p) => (p.id === player.id ? player : p)) : [...world.players, player],
    },
    message,
  };
}

/** A stand-in until payments land: the organiser ticks somebody off. */
export function markPaid(world: DoorWorld, playerId: string): DoorAnswer {
  const player = world.players.find((p) => p.id === playerId);
  if (!player) return no("That player is not in this season.");
  if (player.paid) return { ok: true, world, message: `${player.displayName} has already paid.` };
  if (player.status !== "invited") return no(`${player.displayName} does not have a spot any more.`);
  return withPlayer(
    world,
    { ...player, paid: true, status: "paid", payBy: undefined },
    `${player.displayName} has paid.`,
  );
}

export function moreTimeToPay(world: DoorWorld, playerId: string, nowMs: number): DoorAnswer {
  const player = world.players.find((p) => p.id === playerId);
  if (!player || player.paid || player.status !== "invited") return no("They do not have an unpaid spot.");
  return withPlayer(
    world,
    { ...player, payBy: runsOut(world.door, HOURS_TO_PAY, nowMs) },
    `${player.displayName} has ${HOURS_TO_PAY} hours from now to pay.`,
  );
}

// What somebody coming in does ------------------------------------------------

export interface Comer {
  userId: string;
  displayName: string;
  photoConsent: boolean;
}

/** Why this person cannot have a spot at all, whatever the door says. */
function barred(world: DoorWorld, userId: string): string | null {
  const me = world.players.find((p) => p.id === userId);
  if (!me || me.status === "withdrawn") return null;
  return me.status === "evacuated" ? LEFT : "You are already in this season.";
}

/**
 * Take a spot, with whichever claim this person has: one offered to them from
 * standby, one held for them by name, or one of whatever the group link has left.
 * The organiser can take a spare one whether or not the link is open.
 */
export function takeSpot(world: DoorWorld, code: string, comer: Comer, nowMs: number): DoorAnswer {
  const stop = barred(world, comer.userId);
  if (stop) return no(stop);

  const offer = world.standby.find((s) => s.userId === comer.userId && s.status === "offered");
  const picked = world.handPicked.find((h) => h.code === code);
  if (picked && !offer) {
    // Whoever used it can come back to it if they lost the spot by not paying.
    if (picked.status === "in" && picked.playerId !== comer.userId) return no(USED);
    if (picked.status === "cancelled") return no(CANCELLED);
  }
  const held = !offer && picked?.status === "waiting" ? picked : undefined;

  // A claim on a spot already counts as gone, so it skips the seat count.
  const claimed = offer !== undefined || held !== undefined;
  const walksIn = claimed || comer.userId === world.door.organiserId;
  const door: Invite = walksIn
    ? { ...world.door, closed: false, opensAt: undefined, expiresAt: undefined, role: "player" }
    : { ...world.door, role: picked ? "player" : world.door.role };
  const roster = {
    ...rosterFromPlayers(world.players),
    taken: claimed ? 0 : world.door.capacity - freeAfterStandby(world),
  };
  const check = joinCheck(door, roster, comer.displayName, { now: new Date(nowMs), userId: comer.userId });
  if (!check.ok) return no(check.message);
  if (check.role === "offsider" && !canAddOffsider(world.players)) {
    return no("This season has all the offsiders it can take. Ask the organiser for a player invite.");
  }

  const name = comer.displayName.trim();
  if (name.length > MAX_NAME_LENGTH) return no(`That is a bit long. Keep it to ${MAX_NAME_LENGTH} characters.`);
  const player = newPlayer(world.seasonId, name, {
    id: comer.userId,
    role: check.role,
    status: check.status,
    paid: check.paid,
    photoConsent: comer.photoConsent,
    ...(check.paid ? {} : { payBy: runsOut(world.door, HOURS_TO_PAY, nowMs) }),
  });
  const joined = withPlayer(world, player, "You're in.");
  return {
    ...joined,
    world: {
      ...joined.world,
      // Somebody whose held spot ran out and who came in another way is in, so
      // nobody holds a second spot for them.
      handPicked: world.handPicked.map((h) =>
        h.code === held?.code ||
        (h.status === "lapsed" && (h.code === code || h.name.toLowerCase() === name.toLowerCase()))
          ? { ...h, status: "in", playerId: comer.userId }
          : h,
      ),
      standby: world.standby.map((s) => (s.userId === comer.userId ? { ...s, status: "in" } : s)),
    },
  };
}

/** "Can't make it". Frees the spot straight away. */
export function declineInvite(world: DoorWorld, code: string): DoorAnswer {
  return changePicked(
    world,
    code,
    (h) => (h.status === "waiting" ? { ...h, status: "declined" } : FINISHED),
    () => "No worries. Your spot has gone back in the pool.",
  );
}

/** Join the queue. Coming back after missing an offer goes to the back of it. */
export function goOnStandby(world: DoorWorld, comer: Comer, nowMs: number): DoorAnswer {
  const stop = barred(world, comer.userId);
  if (stop) return no(stop);
  const state = doorState(world.door, nowMs);
  if (state === "under-way") return no(TOO_LATE);
  if (state === "closed") return no("This season has closed its invites.");
  const name = comer.displayName.trim();
  if (name.length < 2) return no("Put in the name your group knows you by.");
  if (name.length > MAX_NAME_LENGTH) return no(`That is a bit long. Keep it to ${MAX_NAME_LENGTH} characters.`);
  const already = world.standby.find((s) => s.userId === comer.userId);
  if (already && (already.status === "waiting" || already.status === "offered")) {
    return { ok: true, world, message: "You are already on standby." };
  }
  const entry: Standby = {
    userId: comer.userId,
    displayName: name,
    photoConsent: comer.photoConsent,
    joinedAt: iso(nowMs),
    status: "waiting",
  };
  return {
    ok: true,
    world: { ...world, standby: [...world.standby.filter((s) => s.userId !== comer.userId), entry] },
    message: "You're on standby.",
  };
}

/** Come off standby, or say no to an offer, which then goes to the next in line. */
export function leaveStandby(world: DoorWorld, userId: string): DoorAnswer {
  const mine = world.standby.find((s) => s.userId === userId);
  if (!mine || (mine.status !== "waiting" && mine.status !== "offered")) return no("You are not on standby.");
  const status = mine.status === "offered" ? "passed" : "left";
  return {
    ok: true,
    world: { ...world, standby: world.standby.map((s) => (s.userId === userId ? { ...s, status } : s)) },
    message: "Done. Thanks for letting us know.",
  };
}

// What the screens show -------------------------------------------------------

export type JoinView =
  | { kind: "in" }
  | { kind: "offered"; until?: string }
  | { kind: "standby"; place: number }
  | { kind: "held"; name: string; until?: string }
  | { kind: "open"; left: number; until?: string; lapsed: boolean }
  | { kind: "not-yet"; opensAt?: string; lapsed: boolean }
  | { kind: "missed-out"; why: "full" | "expired"; lapsed: boolean }
  | { kind: "dead-end"; message: string };

/**
 * Which of the join screen's faces to show. The server checks everything again;
 * this only saves somebody pressing a button that would refuse them.
 */
export function joinView(
  input: {
    personal: Invite | null;
    door: Invite | null;
    me: Player | null;
    standby: Standby | null;
    userId: string;
  },
  nowMs: number,
): JoinView {
  const { personal, door, me, standby, userId } = input;
  const dead = (message: string): JoinView => ({ kind: "dead-end", message });
  if (!door) return dead("That code does not match a season. Check it with whoever sent you the link.");
  if (me?.status === "evacuated") return dead(LEFT);
  if (me && me.status !== "withdrawn") return { kind: "in" };

  const state = doorState(door, nowMs);
  if (state === "under-way") return dead(TOO_LATE);
  if (standby?.status === "offered" && !past(standby.offerExpiresAt, nowMs)) {
    return { kind: "offered", until: standby.offerExpiresAt };
  }
  if (personal?.holdStatus === "in" && !me) return dead(USED);
  if (personal?.holdStatus === "cancelled") return dead(CANCELLED);
  if (personal?.holdStatus === "waiting" && !past(personal.expiresAt, nowMs)) {
    return { kind: "held", name: personal.forName ?? "", until: personal.expiresAt };
  }
  if (standby?.status === "waiting") return { kind: "standby", place: standby.place ?? 1 };

  const lapsed = personal !== null && personal.holdStatus !== "declined";
  const left = remainingSeats(door, { taken: spotsGone(door, nowMs), names: [] });
  // Whoever runs the season does not have to wait at their own door.
  if (userId === door.organiserId && left > 0) return { kind: "open", left, lapsed: false };
  if (state === "closed") return dead("This season has closed its invites.");
  if (state === "not-open" || state === "opens-later") {
    return { kind: "not-yet", opensAt: state === "opens-later" ? door.opensAt : undefined, lapsed };
  }
  if (state === "expired") return { kind: "missed-out", why: "expired", lapsed };
  if (left <= 0) return { kind: "missed-out", why: "full", lapsed };
  return { kind: "open", left, until: door.expiresAt, lapsed };
}

/** Spots gone, going by the group link alone: taken, still being held, or spoken for by standby. */
export function spotsGone(door: Invite, nowMs: number): number {
  const held = (door.heldUntil ?? []).filter((at) => ms(at) > nowMs).length;
  return Math.min(door.capacity, door.seatsTaken + held + (door.standbyWaiting ?? 0));
}

/** "2 days 4 hours", "3 hours 10 minutes", "4:05". Two units at most, and the last hour counts the seconds. */
export function timeLeft(until: string, nowMs: number): string {
  const s = Math.max(0, Math.ceil((ms(until) - nowMs) / 1000));
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const days = Math.floor(s / 86_400);
  const hours = Math.floor((s % 86_400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (days > 0) return hours > 0 ? `${unit(days, "day")} ${unit(hours, "hour")}` : unit(days, "day");
  if (hours > 0) return minutes > 0 ? `${unit(hours, "hour")} ${unit(minutes, "minute")}` : unit(hours, "hour");
  return `${minutes}:${String(s % 60).padStart(2, "0")}`;
}

/** The message that goes out from the organiser's own phone. It has to sound like them, not like us. */
export function inviteMessage(input: {
  name: string;
  seasonName: string;
  link: string;
  time?: InviteTime;
}): string {
  const hours = INVITE_TIMES.find((t) => t.id === input.time)?.hours;
  const clock = hours ? ` It's held for ${inviteTimeName(input.time).toLowerCase()}.` : "";
  return (
    `${input.name}, I've saved you a spot in ${input.seasonName || "a season"} on TeamIsland. ` +
    `It's a reality-show game we play on our phones: challenges, alliances and secret votes.${clock} ` +
    `This link is just for you, so tap it and tell me if you're in: ${input.link}`
  );
}
