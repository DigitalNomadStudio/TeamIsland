"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { homeRoom } from "@/modules/camp";
import { ROOM_ORDER } from "@/modules/messaging";
import { watchMyRooms, watchRoom } from "@/lib/firebase/chats";
import type { MemberDoc } from "@/lib/firebase/chat-docs";
import { openChats } from "@/app/season/[id]/chats/actions";

/** Your tribe's room, and whether anything new has landed there or anywhere else. */
export function useCampChat(user: User | null, seasonId: string) {
  const [rooms, setRooms] = useState<MemberDoc[]>([]);
  const [lastAt, setLastAt] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    return watchMyRooms(seasonId, user.uid, setRooms, () => setRooms([]));
  }, [user, seasonId]);

  // Bring the rooms up to date with the season, the same as the chats screen does.
  useEffect(() => {
    if (!user) return;
    void user
      .getIdToken()
      .then((token) => openChats(token, seasonId))
      .catch(() => undefined);
  }, [user, seasonId]);

  const open = rooms
    .filter((m) => m.status === "open")
    .sort((a, b) => ROOM_ORDER.indexOf(a.kind) - ROOM_ORDER.indexOf(b.kind));
  const ids = open.map((m) => m.roomId).join("|");

  useEffect(() => {
    if (!ids) return;
    const stops = ids.split("|").map((id) =>
      watchRoom(
        seasonId,
        id,
        (room) => setLastAt((was) => ({ ...was, [id]: room?.lastMessageAt ?? "" })),
        () => undefined,
      ),
    );
    return () => stops.forEach((stop) => stop());
  }, [seasonId, ids]);

  const unread = (m: MemberDoc) => !!lastAt[m.roomId] && (!m.seenAt || lastAt[m.roomId] > m.seenAt);
  const home = homeRoom(rooms);
  return {
    home,
    homeUnread: !!home && unread(home),
    /** Other rooms with something new in them. */
    others: open.filter((m) => m !== home && unread(m)).length,
  };
}
