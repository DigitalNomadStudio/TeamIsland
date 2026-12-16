/**
 * The season's door, on the server. The rules are game core's door.ts; this
 * reads the season's spots, makes one change, puts the door right, writes what
 * moved, and buzzes anybody who has just been offered a spot.
 *
 * Every change goes through here because spots are counted across the group link,
 * the hand-picked invites and standby at once. Two people pressing the button at
 * the same moment run one after the other, so they cannot both get the last spot.
 *
 * Server only.
 */
import type { Firestore, Transaction } from "firebase-admin/firestore";
import {
  normaliseCode,
  personalInvite,
  settle,
  type DoorAnswer,
  type DoorWorld,
  type HandPicked,
  type Invite,
  type Membership,
  type Player,
  type Season,
  type Standby,
} from "@/modules/game-core";
import { COLLECTIONS, paths } from "./collections";
import { sendToPlayers, type PushSender } from "./notify-server";

export interface DoorResult {
  ok: boolean;
  message: string;
}

async function load(db: Firestore, tx: Transaction, seasonId: string): Promise<DoorWorld | null> {
  const seasonSnap = await tx.get(db.doc(paths.season(seasonId)));
  const code = seasonSnap.exists ? (seasonSnap.data() as Season).inviteCode : undefined;
  if (!code) return null;
  const [door, players, handPicked, standby] = await Promise.all([
    tx.get(db.doc(paths.invite(code))),
    tx.get(db.collection(paths.players(seasonId))),
    tx.get(db.collection(paths.handPicked(seasonId))),
    tx.get(db.collection(paths.standby(seasonId))),
  ]);
  // The season names its own link, so check the link agrees before writing to it.
  if (!door.exists || (door.data() as Invite).seasonId !== seasonId) return null;
  return {
    seasonId,
    door: door.data() as Invite,
    players: players.docs.map((d) => d.data() as Player),
    handPicked: handPicked.docs.map((d) => d.data() as HandPicked),
    standby: standby.docs.map((d) => d.data() as Standby),
  };
}

/** Order of keys does not matter and neither does a field that is undefined. */
const print = (value: object) =>
  JSON.stringify(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)));

function changed<T extends object>(before: T[], after: T[], id: (item: T) => string): T[] {
  const was = new Map(before.map((item) => [id(item), print(item)]));
  return after.filter((item) => was.get(id(item)) !== print(item));
}

function save(db: Firestore, tx: Transaction, before: DoorWorld, after: DoorWorld) {
  const { seasonId, door } = after;
  if (print(before.door) !== print(door)) {
    // Set whole, so a link from before drops the list of names it used to carry.
    const { takenNames: _names, ...clean } = door as Invite & { takenNames?: unknown };
    void _names;
    tx.set(db.doc(paths.invite(door.code)), clean);
  }
  for (const p of changed(before.players, after.players, (x) => x.id)) {
    tx.set(db.doc(paths.player(seasonId, p.id)), p);
  }
  for (const h of changed(before.handPicked, after.handPicked, (x) => x.code)) {
    tx.set(db.doc(`${paths.handPicked(seasonId)}/${h.code}`), h);
    // What the person opening the link sees. A brand new code must not land on
    // another season's invite, so that write refuses to replace one.
    const ref = db.doc(paths.invite(h.code));
    const fresh = !before.handPicked.some((x) => x.code === h.code);
    if (fresh) tx.create(ref, personalInvite(door, h));
    else tx.set(ref, personalInvite(door, h));
  }
  for (const s of changed(before.standby, after.standby, (x) => x.userId)) {
    tx.set(db.doc(`${paths.standby(seasonId)}/${s.userId}`), s);
  }
}

/**
 * Make one change to a season's door. `rule` is one of game core's; leave it out
 * to only put the door right for this moment, which is what the clock does.
 */
export async function changeDoor(
  db: Firestore,
  sender: PushSender | null,
  seasonId: string,
  nowMs: number,
  rule?: (world: DoorWorld) => DoorAnswer,
): Promise<DoorResult> {
  const done = await db.runTransaction(async (tx) => {
    const world = await load(db, tx, seasonId);
    if (!world) return { ok: false as const, message: "That season has no invite." };
    const answer: DoorAnswer = rule ? rule(world) : { ok: true, world, message: "" };
    if (!answer.ok) return answer;
    const settled = settle(answer.world, nowMs);
    save(db, tx, world, settled.world);

    // The season shows up in "my seasons" from the moment they are in.
    const wasIn = new Set(world.players.filter((p) => p.status !== "withdrawn").map((p) => p.id));
    for (const p of settled.world.players) {
      if (wasIn.has(p.id) || p.status === "withdrawn") continue;
      // The organiser already has a line, and it says organiser.
      if (p.id === world.door.organiserId) continue;
      const membership: Membership = {
        seasonId,
        seasonName: world.door.seasonName,
        role: p.role,
        joinedAt: new Date(nowMs).toISOString(),
      };
      tx.set(db.doc(`${COLLECTIONS.users}/${p.id}/memberships/${seasonId}`), membership);
    }
    return { ok: true as const, message: answer.message, settled };
  });
  if (!done.ok) return { ok: false, message: done.message };

  // The change has landed. A buzz that fails does not undo it.
  if (sender) {
    const { world, offers, released } = done.settled;
    const name = world.door.seasonName || "Your season";
    const url = `/join/${world.door.code}`;
    const buzz = async (uid: string, key: string, title: string, body: string) => {
      try {
        await sendToPlayers(db, sender, [uid], { key, title, body, url });
      } catch (error) {
        console.error("A standby notification did not go.", error);
      }
    };
    await Promise.all([
      ...offers.map((o) =>
        buzz(o.userId, `offer-${seasonId}-${o.offerExpiresAt}`, "A spot has come up", `${name} has a spot for you. Tap to take it before it goes to the next in line.`),
      ),
      ...released.map((p) =>
        buzz(p.id, `released-${seasonId}-${p.id}`, "Your spot has gone", `The time to pay for ${name} ran out, so your spot went to the next in line. You can go on standby.`),
      ),
    ]);
  }
  return { ok: true, message: done.message };
}

/** Which season a code belongs to. Takes a group link or a hand-picked invite. */
export async function seasonForCode(db: Firestore, code: string): Promise<string | null> {
  const tidy = normaliseCode(code);
  if (!tidy) return null;
  const snap = await db.doc(paths.invite(tidy)).get();
  return snap.exists ? (snap.data() as Invite).seasonId : null;
}

/**
 * Every door with a clock that has run out. The link says when that next
 * happens, so a quiet season costs the island's clock nothing at all.
 */
export async function settleDueDoors(
  db: Firestore,
  sender: PushSender | null,
  nowMs: number,
): Promise<{ season: string; error?: string }[]> {
  const due = await db.collection(COLLECTIONS.invites).where("nextDue", "<=", new Date(nowMs).toISOString()).get();
  const report: { season: string; error?: string }[] = [];
  for (const d of due.docs) {
    const season = (d.data() as Invite).seasonId;
    try {
      await changeDoor(db, sender, season, nowMs);
      report.push({ season });
    } catch (error) {
      report.push({ season, error: String(error) });
    }
  }
  return report;
}
