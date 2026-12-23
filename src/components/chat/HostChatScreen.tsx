"use client";

/**
 * Everything the host has said, in one place: what everybody hears, and what is only for
 * this player. Still two rooms underneath, because one of them is private.
 */
import { useEffect, useRef, useState } from "react";
import type { Season } from "@/modules/game-core";
import { getHost } from "@/modules/host";
import { chatSections } from "@/modules/messaging";
import { useUser } from "@/lib/firebase/auth";
import { watchSeason } from "@/lib/firebase/seasons";
import { watchLines, watchMyRooms } from "@/lib/firebase/chats";
import type { LineDoc, MemberDoc } from "@/lib/firebase/chat-docs";
import { seenChat } from "@/app/season/[id]/chats/actions";
import { Frame } from "./ChatRoomScreen";
import { HostLines } from "./HostLines";

export function HostChatScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [rooms, setRooms] = useState<MemberDoc[] | null>(null);
  const [said, setSaid] = useState<Record<string, LineDoc[]>>({});
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => watchSeason(seasonId, setSeason, () => setSeason(null)), [seasonId]);
  useEffect(() => {
    if (!user) return;
    return watchMyRooms(seasonId, user.uid, setRooms, () => setRooms([]));
  }, [seasonId, user]);

  const mine = user && rooms ? chatSections(rooms, user.uid).host : [];
  const ids = mine.map((m) => m.roomId).join("|");
  useEffect(() => {
    if (!ids) return;
    const stops = ids
      .split("|")
      .map((id) => watchLines(seasonId, id, (lines) => setSaid((was) => ({ ...was, [id]: lines })), () => {}));
    return () => stops.forEach((stop) => stop());
  }, [seasonId, ids]);

  const lines = Object.values(said)
    .flat()
    .sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  const lastLineId = lines[lines.length - 1]?.id;
  // Down to the newest, and both rooms are read: the dot goes, and the phone does not buzz.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
    if (!user || !ids || document.visibilityState !== "visible") return;
    void user
      .getIdToken()
      .then((token) => Promise.all(ids.split("|").map((id) => seenChat(token, seasonId, id))))
      .catch(() => {});
  }, [lastLineId, user, ids, seasonId]);

  if (!configured) return <Frame seasonId={seasonId} title="No database behind this build" />;
  if (loading || (user && rooms === null)) return <Frame seasonId={seasonId} title="One moment" />;
  if (!user || mine.length === 0) {
    return (
      <Frame seasonId={seasonId} title="You&rsquo;re not in this one">
        <p className="px-4 pt-4 text-mute">Sign in with the account you joined this season on.</p>
      </Frame>
    );
  }

  const onlyMine = new Set(mine.filter((m) => m.kind === "host-direct").map((m) => m.roomId));
  return (
    <Frame seasonId={seasonId} title={season ? getHost(season.setup.hostId).name : "The host"} subtitle="What the host has to say">
      <HostLines ref={list} lines={lines} isPrivate={(line) => onlyMine.has(line.roomId)} user={user} seasonId={seasonId} />
      <p className="shrink-0 border-t border-edge px-4 py-4 text-sm text-mute">
        Nobody replies here. The host talks; it does not answer.
      </p>
    </Frame>
  );
}
