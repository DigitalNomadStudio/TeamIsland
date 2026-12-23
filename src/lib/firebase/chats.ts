"use client";

/**
 * The phone's side of the chats: watch the rooms you are in and what is said
 * in them. That is all a phone can do with a chat directly. Sending,
 * reporting and starting a room go through the server.
 */
import { collection, doc, limitToLast, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { getDb } from "./client";
import { chatPaths, type LineDoc, type MemberDoc, type RoomDoc } from "./chat-docs";

/** Enough to scroll back through a scramble night without loading the season. */
const LINES_SHOWN = 200;

export function watchMyRooms(
  seasonId: string,
  uid: string,
  onChange: (members: MemberDoc[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    query(collection(d, chatPaths.members(seasonId)), where("playerId", "==", uid)),
    (snap) => onChange(snap.docs.map((s) => s.data() as MemberDoc)),
    onError,
  );
}

export function watchRoom(
  seasonId: string,
  roomId: string,
  onChange: (room: RoomDoc | null) => void,
  onError?: (error: Error) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, chatPaths.room(seasonId, roomId)),
    (snap) => onChange(snap.exists() ? (snap.data() as RoomDoc) : null),
    onError,
  );
}

export function watchLines(
  seasonId: string,
  roomId: string,
  onChange: (lines: LineDoc[]) => void,
  onError?: (error: Error) => void,
  howMany = LINES_SHOWN,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    query(collection(d, chatPaths.lines(seasonId, roomId)), orderBy("sentAt"), limitToLast(howMany)),
    (snap) => onChange(snap.docs.map((s) => s.data() as LineDoc)),
    onError,
  );
}

/** The season's tribes, for naming the tribe chats. */
export function watchTribes(
  seasonId: string,
  onChange: (tribes: { id: string; name: string }[]) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    collection(d, `seasons/${seasonId}/tribes`),
    (snap) => onChange(snap.docs.map((s) => ({ id: s.id, name: (s.data().name as string) ?? "" }))),
    () => onChange([]),
  );
}

/** One membership: what this person may do in this room. Null once it is taken away. */
export function watchMyMembership(
  seasonId: string,
  roomId: string,
  uid: string,
  onChange: (member: MemberDoc | null) => void,
  onError?: (error: Error) => void,
): () => void {
  const d = getDb();
  if (!d) return () => {};
  return onSnapshot(
    doc(d, chatPaths.member(seasonId, `${roomId}_${uid}`)),
    (snap) => onChange(snap.exists() ? (snap.data() as MemberDoc) : null),
    onError,
  );
}
