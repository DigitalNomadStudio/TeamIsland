"use client";

import { useEffect, useState } from "react";
import type { MemberDoc } from "@/lib/firebase/chat-docs";
import { watchRoom } from "@/lib/firebase/chats";

/** Whether anything new has landed in any of these rooms since this person last had it open. */
export function useUnread(seasonId: string, members: MemberDoc[]): boolean {
  const [last, setLast] = useState<Record<string, string | undefined>>({});
  const ids = members.map((m) => m.roomId).join("|");
  useEffect(() => {
    if (!ids) return;
    const stops = ids
      .split("|")
      .map((id) =>
        watchRoom(
          seasonId,
          id,
          (room) => setLast((was) => ({ ...was, [id]: room?.lastMessageAt })),
          // The room stopped being theirs. It drops off the list by itself.
          () => {},
        ),
      );
    return () => stops.forEach((stop) => stop());
  }, [seasonId, ids]);
  return members.some((m) => {
    const at = last[m.roomId];
    return at !== undefined && (!m.seenAt || at > m.seenAt);
  });
}
