/**
 * Chats on the server: the only code that writes a message, a room or a case.
 *
 * Thin, like council on the server. The room rules, the word list and the
 * reporting rules are Messaging's; what a case is and what each button does is
 * Admin's; when a phone buzzes is Notifications'. This file reads the season,
 * hands it to those, and writes back what it gets.
 *
 * Every message comes through here so the word list runs where nobody can
 * remove it (docs/chat-safety.md). The database rules let a phone read the
 * rooms it belongs to and write nothing.
 *
 * Takes the database as an argument so the emulator test can drive it too.
 * Server only.
 */
import { FieldValue, type Firestore, type WriteBatch } from "firebase-admin/firestore";
import { evacuate, type Player, type Season } from "@/modules/game-core";
import { chatsAreQuiet } from "@/modules/exile";
import { getHost, hostLines, writtenLine } from "@/modules/host";
import {
  chatStateFrom,
  createRoomCheck,
  findRoom,
  playerMadeRoomId,
  reportMessage,
  roomAccess,
  roomId as roomIdFor,
  seasonMemberships,
  seasonRooms,
  sendMessage,
  type ChatRoom,
  type MessagingSeasonState,
  type StoredTribe,
} from "@/modules/messaging";
import {
  addReport,
  caseId,
  closeCase,
  notesAgainst,
  openCase,
  queueFor,
  supportPlayerIds,
  type CaseDecision,
  type CaseOutcome,
  type ChatCase,
  type Reviewer,
} from "@/modules/admin";
import { chatAlert, chatAlertDue } from "@/modules/notifications";
import { chatPaths, type LineDoc, type MemberDoc, type RoomDoc } from "./chat-docs";
import { paths } from "./collections";
import { changeDoor } from "./door-server";
import { exilePaths, type ExileMessageDoc, type ExileWeekDoc } from "./exile-docs";
import { sendToPlayers, type PushSender } from "./notify-server";

export interface Loaded {
  season: Season;
  state: MessagingSeasonState;
}

const iso = (ms: number) => new Date(ms).toISOString();

/** Everything the room rules need, read fresh. Null when there is no such season. */
export async function loadChat(db: Firestore, seasonId: string, nowMs: number): Promise<Loaded | null> {
  const [seasonSnap, playerSnap, tribeSnap, madeSnap, supportSnap] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    db.collection(paths.players(seasonId)).get(),
    db.collection(paths.tribes(seasonId)).get(),
    db.collection(chatPaths.rooms(seasonId)).where("playerMade", "==", true).get(),
    db.collection(chatPaths.cases(seasonId)).where("toldVia", "==", "support").get(),
  ]);
  if (!seasonSnap.exists) return null;
  const season = { ...(seasonSnap.data() as Season), id: seasonId };
  const state = chatStateFrom({
    season,
    players: playerSnap.docs.map((d) => d.data() as Player),
    tribes: tribeSnap.docs.map((d) => d.data() as StoredTribe),
    playerMadeRooms: madeSnap.docs.map((d) => {
      const r = d.data() as RoomDoc;
      return {
        id: r.id,
        kind: r.kind as "private" | "alliance",
        playerIds: r.playerIds,
        openedAtPeriod: r.openedAtPeriod,
      };
    }),
    supportPlayerIds: supportPlayerIds(supportSnap.docs.map((d) => d.data() as ChatCase)),
    nowMs,
  });
  return { season, state };
}

function fingerprint(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36) + ":" + text.length;
}

/**
 * Bring the stored rooms and memberships into line with the season. Rooms are
 * derived from season state rather than patched, so this is the one place they
 * change: a torch going out, an evacuation, a new alliance group.
 *
 * Cheap when nothing has changed: the whole picture is fingerprinted and a
 * matching fingerprint stops it after one read. A membership the season no
 * longer gives is deleted, which is what takes a room off somebody: the
 * database rules check for the membership on every read.
 */
export async function syncRooms(db: Firestore, seasonId: string, nowMs: number, loaded?: Loaded | null) {
  const got = loaded ?? (await loadChat(db, seasonId, nowMs));
  if (!got) return { changed: false, rooms: 0, members: 0 };
  const { state } = got;
  const rooms = seasonRooms(state);
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const members: MemberDoc[] = seasonMemberships(state).map((m) => {
    const r = byId.get(m.roomId) as ChatRoom;
    return {
      ...m,
      status: r.status,
      readableBy: r.readableBy,
      oneWay: r.oneWay,
      tribeId: r.tribeId,
      roomPlayerIds: r.playerIds,
    };
  });

  const print = fingerprint(JSON.stringify([rooms, members]));
  const syncRef = db.doc(chatPaths.sync(seasonId));
  if ((await syncRef.get()).data()?.fingerprint === print) {
    return { changed: false, rooms: rooms.length, members: members.length };
  }

  const [haveRooms, haveMembers] = await Promise.all([
    db.collection(chatPaths.rooms(seasonId)).select("status").get(),
    db.collection(chatPaths.members(seasonId)).select().get(),
  ]);
  const writes: ((b: WriteBatch) => void)[] = [];
  for (const r of rooms) {
    writes.push((b) => b.set(db.doc(chatPaths.room(seasonId, r.id)), r, { merge: true }));
  }
  // A room the season no longer has is closed, never deleted: the history
  // belongs to the people who were in it.
  for (const d of haveRooms.docs) {
    if (!byId.has(d.id) && d.data().status === "open") {
      writes.push((b) => b.set(d.ref, { status: "read-only" }, { merge: true }));
    }
  }
  const wanted = new Set(members.map((m) => m.id));
  for (const m of members) {
    writes.push((b) => b.set(db.doc(chatPaths.member(seasonId, m.id)), m, { merge: true }));
  }
  for (const d of haveMembers.docs) {
    if (!wanted.has(d.id)) writes.push((b) => b.delete(d.ref));
  }
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    writes.slice(i, i + 400).forEach((w) => w(batch));
    await batch.commit();
  }
  await syncRef.set({ fingerprint: print, at: iso(nowMs) });
  return { changed: true, rooms: rooms.length, members: members.length };
}

/** A name to put on a message. The organiser often has no player record, so their profile. */
async function nameFor(db: Firestore, got: Loaded, uid: string): Promise<string> {
  const player = got.state.players.find((p) => p.id === uid);
  if (player && player.displayName !== "Organiser") return player.displayName;
  const profile = await db.doc(`users/${uid}`).get();
  return (profile.data()?.displayName as string | undefined) || "The organiser";
}

export interface SendResult {
  ok: boolean;
  /** Safe to show the player who sent it. */
  message?: string;
  /** It did not reach the room: the word list held it for a person. */
  held?: boolean;
  id?: string;
  /** Players whose phones were told. For the tests and the logs. */
  alerted?: string[];
}

/**
 * Post a message. The room rules decide whether this person may, the word list
 * decides whether it sends. A held message never touches the room: it goes
 * straight onto a case.
 */
export async function postMessage(
  db: Firestore,
  sender: PushSender | null,
  uid: string,
  seasonId: string,
  roomId: string,
  body: string,
  nowMs: number,
  /** Said from the map in Buried Treasure, counting from this hole. */
  hole?: LineDoc["hole"],
): Promise<SendResult> {
  const got = await loadChat(db, seasonId, nowMs);
  const room = got && findRoom(got.state, roomId);
  const author = got?.state.players.find((p) => p.id === uid);
  if (!got || !room || !author) return { ok: false, message: "You cannot post in this room." };
  // A twist Exile Island chose: the main game's own chats shut for an hour.
  if (room.side === "in-play") {
    const week = (await db.doc(exilePaths.week(seasonId, got.state.period)).get()).data() as ExileWeekDoc | undefined;
    if (chatsAreQuiet(week?.twist, nowMs)) {
      return { ok: false, message: `${week?.twist?.name}. The chats are shut for the hour.` };
    }
  }

  const id = db.collection(chatPaths.lines(seasonId, roomId)).doc().id;
  const sentAt = iso(nowMs);
  const result = sendMessage({ id, room, author, state: got.state, body, sentAt });
  if (!result.message) return { ok: false, message: result.check.message };

  const m = result.message;
  const authorName = await nameFor(db, got, uid);
  const writes: Promise<unknown>[] = [];
  if (m.status === "sent") {
    const line: LineDoc = {
      id,
      seasonId,
      roomId,
      authorId: uid,
      authorName,
      body: m.body,
      sentAt,
      status: "sent",
      attributed: true,
      ...(hole ? { hole } : {}),
    };
    writes.push(db.doc(`${chatPaths.lines(seasonId, roomId)}/${id}`).set(line));
    writes.push(db.doc(chatPaths.room(seasonId, roomId)).set({ lastMessageAt: sentAt }, { merge: true }));
  }
  if (result.flag) {
    const c = openCase({
      message: { id, seasonId, roomId, authorId: uid, body: m.body, sentAt },
      roomKind: room.kind,
      authorName,
      flag: result.flag,
      at: sentAt,
    });
    writes.push(db.doc(chatPaths.case(seasonId, c.id)).set(c));
  }
  await Promise.all(writes);

  if (m.status !== "sent") {
    return {
      ok: true,
      held: true,
      id,
      message: "That one did not send. It has gone to the people who keep the chats safe.",
    };
  }
  const alerted = await alertRoom(db, sender, got.season, room, uid, nowMs);
  return { ok: true, id, alerted };
}

/**
 * Buzz the phones a new message is due to, by the rule in Notifications. The
 * decision and the `alertedAt` stamp happen in one transaction, so two
 * messages landing together buzz a phone once.
 */
export async function alertRoom(
  db: Firestore,
  sender: PushSender | null,
  season: Season,
  room: Pick<ChatRoom, "id" | "kind">,
  authorId: string,
  nowMs: number,
): Promise<string[]> {
  const query = db.collection(chatPaths.members(season.id)).where("roomId", "==", room.id);
  const due = await db.runTransaction(async (tx) => {
    const snap = await tx.get(query);
    const out: string[] = [];
    for (const d of snap.docs) {
      const m = d.data() as MemberDoc;
      const member = {
        playerId: m.playerId,
        kind: m.kind,
        access: m.access,
        seenAtMs: m.seenAt ? Date.parse(m.seenAt) : undefined,
        alertedAtMs: m.alertedAt ? Date.parse(m.alertedAt) : undefined,
      };
      if (!chatAlertDue({ nowMs, authorId, member })) continue;
      out.push(m.playerId);
      tx.update(d.ref, { alertedAt: iso(nowMs) });
    }
    return out;
  });
  if (due.length === 0) return due;

  const push = chatAlert({
    seasonId: season.id,
    seasonName: season.setup?.name ?? "",
    roomId: room.id,
    kind: room.kind,
  });
  let delivered = 0;
  let errors: string[] = [];
  if (sender) {
    try {
      ({ delivered, errors } = await sendToPlayers(db, sender, due, push));
    } catch (error) {
      errors = [String(error)];
    }
  }
  // A short record of each buzz: who, which room, never what was said.
  await db.collection(chatPaths.alerts(season.id)).add({
    roomId: room.id,
    kind: room.kind,
    to: due,
    at: iso(nowMs),
    delivered,
    errors,
    sent: Boolean(sender),
  });
  return due;
}

/** The phone has the room open. Stops it buzzing for messages they are reading. */
export async function markSeen(db: Firestore, uid: string, seasonId: string, roomId: string, nowMs: number) {
  const ref = db.doc(chatPaths.member(seasonId, `${roomId}_${uid}`));
  const snap = await ref.get();
  if (snap.exists) await ref.update({ seenAt: iso(nowMs) });
}

export interface StartResult {
  ok: boolean;
  message?: string;
  roomId?: string;
}

/** A player starts a private chat or an alliance group. */
export async function startRoom(
  db: Firestore,
  uid: string,
  seasonId: string,
  kind: "private" | "alliance",
  otherIds: string[],
  nowMs: number,
): Promise<StartResult> {
  const got = await loadChat(db, seasonId, nowMs);
  if (!got) return { ok: false, message: "That season is not running." };
  const playerIds = [...new Set([uid, ...otherIds])];
  if (kind === "private" && playerIds.length !== 2) {
    return { ok: false, message: "A private chat is the two of you." };
  }
  const check = createRoomCheck(kind, playerIds, got.state);
  if (!check.allowed) return { ok: false, message: check.note };

  const id = playerMadeRoomId(seasonId, kind, playerIds, db.collection("x").doc().id);
  const ref = db.doc(chatPaths.room(seasonId, id));
  const fresh = await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, {
      id,
      seasonId,
      kind,
      playerIds,
      openedAtPeriod: got.state.period,
      playerMade: true,
      createdBy: uid,
      createdAt: iso(nowMs),
    });
    return true;
  });
  // A private chat between the same two is always the same room.
  await syncRooms(db, seasonId, nowMs, fresh ? null : got);
  return { ok: true, roomId: id };
}

export interface ReportResult {
  ok: boolean;
  message: string;
}

/**
 * A player pressed report. Always reaches a person, whatever the words were.
 * Nobody is told who reported it, least of all the player who wrote it.
 */
export async function reportLine(
  db: Firestore,
  uid: string,
  seasonId: string,
  roomId: string,
  lineId: string,
  nowMs: number,
): Promise<ReportResult> {
  const got = await loadChat(db, seasonId, nowMs);
  const room = got && findRoom(got.state, roomId);
  const reporter = got?.state.players.find((p) => p.id === uid);
  if (!got || !room || !reporter || roomAccess(room, reporter, got.state) === "none") {
    return { ok: false, message: "You can only report a message in a room you are in." };
  }
  const lineRef = db.doc(`${chatPaths.lines(seasonId, roomId)}/${lineId}`);
  const at = iso(nowMs);
  const { oversight, junior } = got.state;

  return db.runTransaction(async (tx) => {
    const lineSnap = await tx.get(lineRef);
    const line = lineSnap.data() as LineDoc | undefined;
    if (!line || line.status !== "sent") return { ok: false, message: "That message is not there any more." };
    if (line.authorId === uid) return { ok: false, message: "That one is yours." };
    if (!line.exile && (!line.attributed || line.authorId === "host")) {
      return { ok: false, message: "The host's messages cannot be reported." };
    }
    // The message from Exile Island has no name on it. The case needs one: a
    // person has to be able to deal with whoever wrote it. The reporter never sees it.
    let from = { id: line.authorId, name: line.authorName };
    if (line.exile) {
      const found = await tx.get(db.collection(exilePaths.all(seasonId)).where("lineId", "==", lineId));
      const sent = found.docs[0]?.data() as ExileMessageDoc | undefined;
      if (!sent) return { ok: false, message: "That message is not there any more." };
      if (sent.fromPlayerId === uid) return { ok: false, message: "That one is yours." };
      const author = got.state.players.find((p) => p.id === sent.fromPlayerId);
      from = { id: sent.fromPlayerId, name: author?.displayName ?? "A player" };
    }
    const caseRef = db.doc(chatPaths.case(seasonId, caseId(lineId)));
    const existing = (await tx.get(caseRef)).data() as ChatCase | undefined;
    const flag = reportMessage(line.body, { oversight, junior });
    const next = addReport(existing ?? null, {
      message: { id: lineId, seasonId, roomId, authorId: from.id, body: line.body, sentAt: line.sentAt },
      roomKind: room.kind,
      authorName: from.name,
      flag,
      at,
      reportedBy: uid,
    });
    tx.set(caseRef, next);
    // Junior seasons pre-moderate: a reported message comes out of the room
    // until a person has looked. The words stay on the case.
    if (flag.holdMessage) tx.update(lineRef, { status: "held", body: "" });
    const to = next.notify.includes("organiser") ? "whoever runs the season" : "the TeamIsland team";
    return {
      ok: true,
      message: `Reported. It has gone to ${to}. Nobody is told who reported it.`,
    };
  });
}

/** Who is asking, as far as cases go. Never taken from the phone's word. */
export async function reviewerFor(db: Firestore, uid: string, seasonId: string): Promise<Reviewer> {
  const [season, staff] = await Promise.all([
    db.doc(paths.season(seasonId)).get(),
    db.doc(chatPaths.staff(uid)).get(),
  ]);
  return {
    uid,
    organiser: season.exists && (season.data() as Season).organiserId === uid,
    platform: staff.exists,
  };
}

export interface CaseView extends ChatCase {
  /** Word-list notes against the same player this season. */
  notesAgainstAuthor: number;
}

/** The queue this reviewer works through for one season. */
export async function casesFor(db: Firestore, reviewer: Reviewer, seasonId: string): Promise<CaseView[]> {
  if (!reviewer.organiser && !reviewer.platform) return [];
  const snap = await db.collection(chatPaths.cases(seasonId)).get();
  const all = snap.docs.map((d) => d.data() as ChatCase);
  return queueFor(all, reviewer).map((c) => ({
    ...c,
    notesAgainstAuthor: notesAgainst(all, c.authorId),
  }));
}

export interface DecideResult {
  ok: boolean;
  message: string;
}

/**
 * A reviewer closes a case. Admin says what the outcome does; this carries it
 * out: the message down or back up, the private word, the evacuation and the
 * host's announcement of it.
 */
export async function decideCase(
  db: Firestore,
  sender: PushSender | null,
  reviewer: Reviewer,
  seasonId: string,
  id: string,
  outcome: CaseOutcome,
  nowMs: number,
): Promise<DecideResult> {
  const at = iso(nowMs);
  const caseRef = db.doc(chatPaths.case(seasonId, id));
  const decision = await db.runTransaction(async (tx) => {
    const snap = await tx.get(caseRef);
    if (!snap.exists) return { ok: false, message: "That case is not there." } as CaseDecision;
    const d = closeCase(snap.data() as ChatCase, outcome, reviewer, at);
    if (d.ok && d.case) tx.set(caseRef, d.case);
    return d;
  });
  if (!decision.ok || !decision.case || !decision.effects) {
    return { ok: false, message: decision.message ?? "That did not go through." };
  }
  const c = decision.case;
  const fx = decision.effects;
  const lineRef = db.doc(`${chatPaths.lines(seasonId, c.roomId)}/${c.messageId}`);

  if (fx.removeMessage) {
    const line = await lineRef.get();
    if (line.exists) await lineRef.update({ status: "removed", body: "" });
  }
  // Nobody who plays can write in the host channel, so a case there is the message
  // from Exile Island. It goes out the way it would have: the host says it, unsigned.
  if (fx.releaseMessage && c.roomKind === "host-channel") {
    const stored = (await db.doc(paths.season(seasonId)).get()).data() as Season | undefined;
    if (stored) {
      const season = { ...stored, id: seasonId };
      await postHostLine(db, sender, season, { ...exileMessageLine(season, c.messageId, c.body), buzz: true }, nowMs);
    }
  } else if (fx.releaseMessage) {
    const line: LineDoc = {
      id: c.messageId,
      seasonId,
      roomId: c.roomId,
      authorId: c.authorId,
      authorName: c.authorName,
      body: c.body,
      sentAt: c.sentAt,
      status: "sent",
      attributed: true,
    };
    await lineRef.set(line);
    await db.doc(chatPaths.room(seasonId, c.roomId)).set({ lastMessageAt: at }, { merge: true });
  }

  const got = await loadChat(db, seasonId, nowMs);
  if (!got) return { ok: true, message: decision.message ?? "Done." };

  if (fx.evacuate) {
    const player = got.state.players.find((p) => p.id === c.authorId);
    if (player && player.status !== "evacuated") {
      const out = evacuate(player, got.state.period);
      await db.doc(paths.player(seasonId, player.id)).set(
        {
          status: out.status,
          leftAtPeriod: out.leftAtPeriod,
          tribeId: FieldValue.delete(),
          ...(out.formerTribeId ? { formerTribeId: out.formerTribeId } : {}),
        },
        { merge: true },
      );
      for (const t of [...got.state.tribes, ...got.state.exileTribes].filter((t) => t.memberIds.includes(player.id))) {
        await db.doc(`${paths.tribes(seasonId)}/${t.id}`).update({ memberIds: FieldValue.arrayRemove(player.id) });
      }
      // Their spot is free, so before the first council it goes to the next in line.
      await changeDoor(db, sender, seasonId, nowMs);
      // The host announces it through the evacuation duty: flat, and never why.
      await hostAnnounce(db, sender, got.season, "evacuation", player.displayName, nowMs);
    }
  }

  // The rooms follow the season: an evacuation takes rooms away, and a word
  // from us opens a support room.
  const fresh = await loadChat(db, seasonId, nowMs);
  await syncRooms(db, seasonId, nowMs, fresh);

  if (fx.tellAuthor && fresh) {
    const toRoom = roomIdFor(seasonId, fx.tellAuthor.roomKind, c.authorId);
    const lineId = db.collection(chatPaths.lines(seasonId, toRoom)).doc().id;
    const fromOrganiser = fx.tellAuthor.roomKind === "organiser-player";
    const word: LineDoc = {
      id: lineId,
      seasonId,
      roomId: toRoom,
      authorId: fromOrganiser ? reviewer.uid : "team",
      authorName: fromOrganiser ? await nameFor(db, fresh, reviewer.uid) : "The TeamIsland team",
      body: fx.tellAuthor.text,
      sentAt: at,
      status: "sent",
      attributed: true,
    };
    await db.doc(`${chatPaths.lines(seasonId, toRoom)}/${lineId}`).set(word);
    await db.doc(chatPaths.room(seasonId, toRoom)).set({ lastMessageAt: at }, { merge: true });
    await alertRoom(db, sender, fresh.season, { id: toRoom, kind: fx.tellAuthor.roomKind }, reviewer.uid, nowMs);
  }
  return { ok: true, message: decision.message ?? "Done." };
}

/**
 * The host says one of its lines in the host channel, which everybody still in
 * the season reads, and the channel buzzes their phones. `subject` is who the
 * line is about, shown beside it, so the line itself never has to name anybody.
 */
export async function hostAnnounce(
  db: Firestore,
  sender: PushSender | null,
  season: Season,
  duty: "evacuation" | "newcomer",
  subject: string,
  nowMs: number,
): Promise<void> {
  const lines = hostLines(getHost(season.setup?.hostId ?? ""), duty);
  // Picked by the subject, so the same arrival always reads the same way.
  const body = lines[[...subject].reduce((n, ch) => n + ch.charCodeAt(0), 0) % lines.length];
  await postHostLine(db, sender, season, { body, subject, buzz: true }, nowMs);
}

/**
 * Put a line the host has already said into the host channel. The words are
 * decided elsewhere and have been through the guardrails; this only writes.
 * `tribeId` puts it in one tribe's own chat instead, for what only they should hear.
 * `buzz` is false when a notification has already told the phones.
 */
export async function postHostLine(
  db: Firestore,
  sender: PushSender | null,
  season: Season,
  line: { body: string; subject?: string; headline?: string; exile?: boolean; id?: string; tribeId?: string; buzz: boolean },
  nowMs: number,
): Promise<void> {
  const at = iso(nowMs);
  const host = getHost(season.setup?.hostId ?? "");
  const kind = line.tribeId ? "tribe" : "host-channel";
  const hostRoom = roomIdFor(season.id, kind, line.tribeId);
  const lineId = line.id ?? db.collection(chatPaths.lines(season.id, hostRoom)).doc().id;
  const announcement: LineDoc = {
    id: lineId,
    seasonId: season.id,
    roomId: hostRoom,
    authorId: "host",
    authorName: host.name,
    body: line.body,
    sentAt: at,
    status: "sent",
    attributed: !line.exile,
    ...(line.subject ? { subject: line.subject } : {}),
    ...(line.headline ? { headline: line.headline } : {}),
    ...(line.exile ? { exile: true } : {}),
  };
  await db.doc(`${chatPaths.lines(season.id, hostRoom)}/${lineId}`).set(announcement);
  await db.doc(chatPaths.room(season.id, hostRoom)).set({ lastMessageAt: at }, { merge: true });
  if (line.buzz) await alertRoom(db, sender, season, { id: hostRoom, kind }, "host", nowMs);
}

/**
 * The one message from Exile Island, as the host delivers it: the host's own
 * line, then the words exactly as they were written, and never whose they are.
 */
export function exileMessageLine(
  season: Season,
  id: string,
  words: string,
): { id: string; headline: string; body: string; exile: true } {
  const line = writtenLine(getHost(season.setup?.hostId ?? ""), "exile-message", id);
  return { id, headline: "A message from Exile Island", body: `${line}\n\n\u201c${words}\u201d`, exile: true };
}
