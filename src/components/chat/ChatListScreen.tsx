"use client";

/**
 * The chats: every room this person is in, live.
 *
 * Which rooms those are is the room rules' call, made on the server from
 * season state and written as one membership per room. This screen lists the
 * memberships and counts nothing. Opening it asks the server to bring the
 * rooms up to date first, so a torch that went out is reflected before the
 * list is read.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getHost } from "@/modules/host";
import type { Player, Season } from "@/modules/game-core";
import {
  ROOM_ORDER,
  chatSettings,
  playerSide,
  roomTitle,
  safetyLine,
  whoCanRead,
} from "@/modules/messaging";
import { useUser } from "@/lib/firebase/auth";
import { watchPlayers, watchSeason } from "@/lib/firebase/seasons";
import { watchMyRooms, watchRoom, watchTribes } from "@/lib/firebase/chats";
import type { MemberDoc, RoomDoc } from "@/lib/firebase/chat-docs";
import { openChats, startChat } from "@/app/season/[id]/chats/actions";
import { ChatShell } from "./parts";
import { NotifyButton } from "@/components/account/NotifyButton";

export function ChatListScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tribes, setTribes] = useState<{ id: string; name: string }[]>([]);
  const [rooms, setRooms] = useState<MemberDoc[] | null>(null);
  const [refused, setRefused] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers), [seasonId]);
  useEffect(() => watchTribes(seasonId, setTribes), [seasonId]);
  useEffect(() => {
    if (!user) return;
    return watchMyRooms(seasonId, user.uid, setRooms, () => setRooms([]));
  }, [seasonId, user]);

  // Bring the rooms up to date with the season. Set state only from the answer.
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    void (async () => {
      try {
        const answer = await openChats(await user.getIdToken(), seasonId);
        if (!stopped && !answer.ok) setProblem(answer.message ?? null);
      } catch {
        if (!stopped) setProblem("No signal. The list may be a little behind.");
      }
    })();
    return () => {
      stopped = true;
    };
  }, [user, seasonId]);

  if (!configured) {
    return (
      <ChatShell step="The chats" title="No database behind this build">
        {null}
      </ChatShell>
    );
  }
  if (loading || (user && !season && !refused)) {
    return <ChatShell step="The chats" title="One moment">{null}</ChatShell>;
  }
  if (!user || refused || !season) {
    return (
      <ChatShell step="The chats" title="You&rsquo;re not in this one">
        <p className="text-mute">The chats are for the people in this season. Sign in with the account you joined on.</p>
        <p className="mt-4">
          <Link href="/seasons" className="text-gold underline">
            My seasons
          </Link>
        </p>
      </ChatShell>
    );
  }

  const uid = user.uid;
  const { oversight, junior } = chatSettings(season);
  const host = getHost(season.setup.hostId);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const tribeName = (id: string) => tribes.find((t) => t.id === id)?.name || undefined;
  const titleOf = (m: MemberDoc) =>
    m.kind === "tribe" && tribeName(m.tribeId ?? "")
      ? `Everyone in ${tribeName(m.tribeId ?? "")}`
      : roomTitle({ kind: m.kind, playerIds: m.roomPlayerIds, tribeId: m.tribeId }, uid, {
      nameOf,
      tribeName,
      hostName: host.name,
    });

  const sorted = [...(rooms ?? [])].sort(
    (a, b) => ROOM_ORDER.indexOf(a.kind) - ROOM_ORDER.indexOf(b.kind) || titleOf(a).localeCompare(titleOf(b)),
  );
  const open = sorted.filter((m) => m.status === "open");
  const closed = sorted.filter((m) => m.status !== "open");

  const me = players.find((p) => p.id === uid);
  const others = players.filter((p) => p.id !== uid && playerSide(p) === "in-play");
  const canStart = !junior && me !== undefined && playerSide(me) === "in-play" && others.length > 0;

  return (
    <ChatShell step={season.setup.name || "The chats"} title="The chats">
      {/* Once the season runs, this is where a phone is asked, not the lounge. */}
      <div className="mb-4">
        <NotifyButton uid={uid} />
      </div>
      {/* The last two or three, a jury, and the finale. */}
      {season.status === "final" ||
      season.status === "complete" ||
      (players.some((p) => p.status === "jury") &&
        players.filter((p) => p.status === "in" || p.status === "finalist").length <= 3) ? (
        <Link
          href={`/season/${seasonId}/finale`}
          className="mb-4 block rounded-xl border border-gold px-4 py-3 transition hover:bg-gold/10"
        >
          <span className="block font-display text-xl text-gold">The finale</span>
          <span className="block text-sm text-mute">
            {season.status === "complete" ? "Who won, and the jury's count." : "The last ones standing face the jury."}
          </span>
        </Link>
      ) : null}
      {/* Nobody is out there until the first torch goes out. */}
      {players.some((p) => p.status === "exile") ? (
        <Link
          href={`/season/${seasonId}/exile`}
          className={`mb-4 block rounded-xl border px-4 py-3 transition hover:border-gold ${
            me?.status === "exile" ? "border-gold" : "border-edge"
          }`}
        >
          <span className="block font-display text-xl text-gold">Exile Island</span>
          <span className="block text-sm text-mute">
            {me?.status === "exile" ? "Your ladder, your tribe and the way back." : "Who is out there, and how they are going."}
          </span>
        </Link>
      ) : null}
      {rooms === null ? (
        <p className="text-mute">Opening the chats&hellip;</p>
      ) : rooms.length === 0 ? (
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
          No rooms yet. They open when the season starts and the tribes are picked.
        </p>
      ) : (
        <ul className="space-y-2">
          {open.map((m) => (
            <RoomRow
              key={m.id}
              seasonId={seasonId}
              member={m}
              title={titleOf(m)}
              label={whoCanRead(m, oversight)}
            />
          ))}
        </ul>
      )}

      {canStart ? (
        picking ? (
          <StartChat
            seasonId={seasonId}
            others={others}
            user={user}
            onCancel={() => setPicking(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="mt-5 w-full rounded-xl border border-gold px-4 py-3 font-display text-xl text-gold"
          >
            Start a chat
          </button>
        )
      ) : null}

      {closed.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-xs tracking-[0.18em] text-mute uppercase">Closed</h2>
          <p className="mt-1 text-sm text-mute">You can read these back. Nobody can add to them.</p>
          <ul className="mt-3 space-y-2">
            {closed.map((m) => (
              <RoomRow
                key={m.id}
                seasonId={seasonId}
                member={m}
                title={titleOf(m)}
                label={whoCanRead(m, oversight)}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-8 text-sm leading-snug text-mute">{safetyLine(oversight)}</p>
      {problem ? <p className="mt-3 text-sm text-fire">{problem}</p> : null}
    </ChatShell>
  );
}

/** One room on the list, with a dot when something new has landed since they last looked. */
function RoomRow({
  seasonId,
  member,
  title,
  label,
}: {
  seasonId: string;
  member: MemberDoc;
  title: string;
  label: string;
}) {
  const [room, setRoom] = useState<RoomDoc | null>(null);
  useEffect(() => watchRoom(seasonId, member.roomId, setRoom), [seasonId, member.roomId]);
  const unread = Boolean(room?.lastMessageAt && (!member.seenAt || room.lastMessageAt > member.seenAt));
  return (
    <li>
      <Link
        href={`/season/${seasonId}/chats/${encodeURIComponent(member.roomId)}`}
        className={`flex items-center gap-3 rounded-xl border bg-night-2 px-4 transition hover:border-gold ${
          member.kind === "tribe" && member.status === "open" ? "border-gold py-5" : "border-edge py-3"
        }`}
      >
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-lg ${unread ? "font-semibold text-sand" : "text-sand"}`}>{title}</span>
          <span className="block truncate text-xs text-mute">Who can read this: {label}</span>
        </span>
        {unread ? <span className="size-3 shrink-0 rounded-full bg-fire" aria-label="New messages" /> : null}
      </Link>
    </li>
  );
}

/** Pick one person for a private chat, or several for an alliance group. */
function StartChat({
  seasonId,
  others,
  user,
  onCancel,
}: {
  seasonId: string;
  others: Player[];
  user: { getIdToken: () => Promise<string> };
  onCancel: () => void;
}) {
  const router = useRouter();
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const kind = chosen.length > 1 ? "alliance" : "private";

  function toggle(id: string) {
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }

  async function start() {
    if (chosen.length === 0 || busy) return;
    setBusy(true);
    try {
      const answer = await startChat(await user.getIdToken(), seasonId, kind, chosen);
      if (answer.ok && answer.roomId) {
        router.push(`/season/${seasonId}/chats/${encodeURIComponent(answer.roomId)}`);
        return;
      }
      setProblem(answer.message ?? "That did not go through.");
    } catch {
      setProblem("No signal. Try again.");
    }
    setBusy(false);
  }

  return (
    <section className="mt-5 rounded-2xl border border-gold bg-night-2 p-4">
      <h2 className="text-2xl text-gold">Who with?</h2>
      <p className="mt-1 text-sm text-mute">
        To talk to your whole tribe, go back and tap Everyone. One person here makes a private chat. Two or more makes an alliance group. Nobody else can see either.
      </p>
      <ul className="mt-3 space-y-1">
        {others.map((p) => (
          <li key={p.id}>
            <label className="flex items-center gap-3 rounded-lg px-2 py-2 text-lg text-sand">
              <input
                type="checkbox"
                checked={chosen.includes(p.id)}
                onChange={() => toggle(p.id)}
                className="size-5 accent-[var(--color-gold)]"
              />
              {p.displayName}
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-3">
        <button
          type="button"
          onClick={start}
          disabled={chosen.length === 0 || busy}
          className="flex-1 rounded-xl bg-fire px-4 py-3 font-display text-xl text-night disabled:opacity-50"
        >
          {chosen.length > 1 ? "Start the group" : "Start the chat"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-xl border border-edge px-4 py-3 text-sand">
          Cancel
        </button>
      </div>
      {problem ? <p className="mt-3 text-sm text-fire">{problem}</p> : null}
    </section>
  );
}
