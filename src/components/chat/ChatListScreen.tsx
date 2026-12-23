"use client";

/**
 * The chats: the tribe first, then everything else, one plain choice each (Les, 23
 * December 2026). Every room this person is in has a place here, live.
 *
 * Which rooms those are is the room rules' call, made on the server from
 * season state and written as one membership per room. This screen lists the
 * memberships and counts nothing. Opening it asks the server to bring the
 * rooms up to date first, so a torch that went out is reflected before the
 * list is read.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { getHost } from "@/modules/host";
import { tribeOf, type Player, type Season, type Tribe } from "@/modules/game-core";
import {
  ROOM_ORDER,
  chatSections,
  chatSettings,
  playerSide,
  roomTitle,
  safetyLine,
  whoCanRead,
} from "@/modules/messaging";
import { useUser } from "@/lib/firebase/auth";
import { watchPlayers, watchSeason, watchSeasonTribes } from "@/lib/firebase/seasons";
import { watchMyRooms } from "@/lib/firebase/chats";
import type { MemberDoc } from "@/lib/firebase/chat-docs";
import { openChats } from "@/app/season/[id]/chats/actions";
import { NotifyButton } from "@/components/account/NotifyButton";
import { HostAvatar } from "@/components/setup/HostAvatar";
import { useNow } from "@/components/roster/useNow";
import { Choice, HeadsIcon, NewDot, NoteIcon } from "./Choice";
import { ChatShell } from "./parts";
import { PickPeople } from "./PickPeople";
import { TribeChatButton } from "./TribeChatButton";
import { useUnread } from "./useUnread";

export function ChatListScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tribes, setTribes] = useState<Tribe[]>([]);
  const [rooms, setRooms] = useState<MemberDoc[] | null>(null);
  const [refused, setRefused] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [picking, setPicking] = useState<"mine" | "everybody" | null>(null);

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers), [seasonId]);
  useEffect(() => watchSeasonTribes(seasonId, setTribes), [seasonId]);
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

  const now = useNow();
  const sections = chatSections(rooms ?? [], user?.uid ?? "");
  const tribeNews = useUnread(seasonId, sections.tribe ? [sections.tribe] : []);
  const hostNews = useUnread(seasonId, sections.host);
  const organiserNews = useUnread(seasonId, sections.organiser ? [sections.organiser] : []);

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
    roomTitle({ kind: m.kind, playerIds: m.roomPlayerIds, tribeId: m.tribeId }, uid, { nameOf, tribeName, hostName: host.name });
  const inOrder = (list: MemberDoc[]) =>
    [...list].sort(
      (a, b) => ROOM_ORDER.indexOf(a.kind) - ROOM_ORDER.indexOf(b.kind) || titleOf(a).localeCompare(titleOf(b)),
    );
  const row = (m: MemberDoc) => (
    <RoomRow key={m.id} seasonId={seasonId} member={m} title={titleOf(m)} label={whoCanRead(m, oversight)} />
  );
  const roomHref = (m: MemberDoc) => `/season/${seasonId}/chats/${encodeURIComponent(m.roomId)}`;

  const me = players.find((p) => p.id === uid);
  const myTribe = tribeOf(tribes, uid);
  const others = players.filter((p) => p.id !== uid && playerSide(p) === "in-play");
  const canStart = !junior && me !== undefined && playerSide(me) === "in-play" && others.length > 0;
  const mates = others.filter((p) => myTribe !== undefined && tribeOf(tribes, p.id)?.id === myTribe.id);
  // One tribe after the merge, so one button. Before it, one for each way round.
  const twoTribes = !season.merged && mates.length < others.length;
  const colours = myTribe ? [myTribe.colour, ...tribes.filter((t) => !t.exile && t.id !== myTribe.id).map((t) => t.colour)] : [];

  if (picking && canStart) {
    const showTribes = picking === "everybody" && twoTribes;
    const list = picking === "mine" ? mates : [...mates, ...others.filter((p) => !mates.includes(p))];
    return (
      <ChatShell step="Make a group" title={picking === "mine" ? "Who from your tribe?" : showTribes ? "Who from both tribes?" : "Who with?"}>
        <PickPeople
          seasonId={seasonId}
          user={user}
          people={list.map((player) => ({ player, tribe: showTribes ? tribeOf(tribes, player.id) : undefined }))}
          onCancel={() => {
            setPicking(null);
            window.scrollTo(0, 0);
          }}
        />
      </ChatShell>
    );
  }
  const pick = (from: "mine" | "everybody") => {
    setPicking(from);
    window.scrollTo(0, 0);
  };
  const firstOpens = Date.parse(season.plan?.periods[0]?.challenges[0]?.opensAt ?? "");

  // First for somebody out there; for everybody else it waits below their own chats.
  // Nobody is out there until the first torch goes out.
  const exileLink = players.some((p) => p.status === "exile") ? (
    <Link
      href={`/season/${seasonId}/exile`}
      className={`my-4 block rounded-xl border px-4 py-3 transition hover:border-gold ${
        me?.status === "exile" ? "border-gold" : "border-edge"
      }`}
    >
      <span className="block font-display text-xl text-gold">Exile Island</span>
      <span className="block text-sm text-mute">
        {me?.status === "exile" ? "Your ladder, your tribe and the way back." : "Who is out there, and how they are going."}
      </span>
    </Link>
  ) : null;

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
      {me?.status === "exile" ? exileLink : null}
      {rooms === null ? (
        <p className="text-mute">Opening the chats&hellip;</p>
      ) : rooms.length === 0 ? (
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
          No rooms yet. They open when the season starts and the tribes are picked.
        </p>
      ) : (
        <>
          {sections.tribe ? (
            <TribeChatButton
              href={roomHref(sections.tribe)}
              colour={myTribe?.colour ?? "#ff7417"}
              tribe={tribeName(sections.tribe.tribeId ?? "")}
              line={now > 0 && firstOpens > now ? "Say hello before the first challenge drops" : undefined}
              unread={tribeNews}
            />
          ) : null}

          {sections.yours.length > 0 ? (
            <section className="mt-7">
              <h2 className="text-2xl text-gold">Your chats</h2>
              <ul className="mt-3 space-y-2">{inOrder(sections.yours).map(row)}</ul>
            </section>
          ) : null}

          <div className="mt-7 space-y-3">
            {canStart && twoTribes && mates.length > 0 ? (
              <Choice
                icon={<HeadsIcon colours={colours.slice(0, 1)} />}
                title="Make a group from your tribe"
                line="Pick one person, or a few."
                onClick={() => pick("mine")}
              />
            ) : null}
            {canStart ? (
              <Choice
                icon={<HeadsIcon colours={season.merged || colours.length === 0 ? [myTribe?.colour ?? "#ff7417"] : colours} />}
                title={twoTribes ? "Make a group from both tribes" : "Make a group"}
                line={twoTribes ? "Anybody still in the game." : "Pick one person, or a few."}
                onClick={() => pick("everybody")}
              />
            ) : null}
            {sections.host.length > 0 ? (
              <Choice
                icon={
                  <span className="block [&>span]:size-12">
                    <HostAvatar hostId={host.id} name={host.name} />
                  </span>
                }
                title="See what the host has to say"
                line={`${host.name}, to everybody and to you.`}
                href={`/season/${seasonId}/chats/host`}
                unread={hostNews}
              />
            ) : null}
            {sections.organiser && season.organiserId !== uid ? (
              <Choice
                icon={<NoteIcon />}
                title="Message the game organiser"
                line="Only the two of you can read it."
                href={roomHref(sections.organiser)}
                unread={organiserNews}
              />
            ) : null}
          </div>
        </>
      )}

      {sections.closed.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-xs tracking-[0.18em] text-mute uppercase">Closed</h2>
          <p className="mt-1 text-sm text-mute">You can read these back. Nobody can add to them.</p>
          <ul className="mt-3 space-y-2">{inOrder(sections.closed).map(row)}</ul>
        </section>
      ) : null}

      {me?.status === "exile" ? null : exileLink}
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
  const unread = useUnread(seasonId, [member]);
  return (
    <li>
      <Link
        href={`/season/${seasonId}/chats/${encodeURIComponent(member.roomId)}`}
        className="flex items-center gap-3 rounded-xl border border-edge bg-night-2 px-4 py-3 transition hover:border-gold"
      >
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-lg ${unread ? "font-semibold text-sand" : "text-sand"}`}>{title}</span>
          <span className="block truncate text-xs text-mute">Who can read this: {label}</span>
        </span>
        {unread ? <NewDot /> : null}
      </Link>
    </li>
  );
}
