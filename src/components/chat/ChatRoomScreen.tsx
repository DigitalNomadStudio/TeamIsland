"use client";

/**
 * One room, live: read it, write in it if it is yours to write in, report
 * anything that crosses the line.
 *
 * The phone reads what the database rules let it, which is the rooms it has a
 * membership for. Sending and reporting go through the server, which runs the
 * room rules and the word list. The box below is enabled from the same
 * membership the server checks, so it never offers a send that will be refused.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ISLAND_TIME_ZONE, type Player, type Season } from "@/modules/game-core";
import { getHost } from "@/modules/host";
import { MAX_MESSAGE_LENGTH, chatSettings, roomTitle, safetyLine, whoCanRead } from "@/modules/messaging";
import { useUser } from "@/lib/firebase/auth";
import { watchPlayers, watchSeason } from "@/lib/firebase/seasons";
import { watchLines, watchMyMembership, watchRoom, watchTribes } from "@/lib/firebase/chats";
import type { LineDoc, MemberDoc, RoomDoc } from "@/lib/firebase/chat-docs";
import { Face } from "@/components/faces/Face";
import { reportChat, seenChat, sendChat } from "@/app/season/[id]/chats/actions";

/** How often an open room tells the server it is being read, at most. */
const SEEN_EVERY_MS = 20_000;

/** Messages that are the game's voice rather than a player's. Not reportable. */
const NOT_A_PLAYER = ["host", "team"];

function timeOf(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

export function ChatRoomScreen({ seasonId, roomId }: { seasonId: string; roomId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tribes, setTribes] = useState<{ id: string; name: string }[]>([]);
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [member, setMember] = useState<MemberDoc | null | undefined>(undefined);
  const [lines, setLines] = useState<LineDoc[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "fire" | "gold" } | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reported, setReported] = useState<Record<string, string>>({});
  const list = useRef<HTMLOListElement>(null);
  const lastSeen = useRef(0);

  useEffect(() => watchSeason(seasonId, setSeason), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers), [seasonId]);
  useEffect(() => watchTribes(seasonId, setTribes), [seasonId]);
  useEffect(() => {
    if (!user) return;
    return watchMyMembership(seasonId, roomId, user.uid, setMember, () => setMember(null));
  }, [seasonId, roomId, user]);
  // The room and its messages are only readable with a membership, so wait for it.
  const isMember = Boolean(member);
  useEffect(() => {
    if (!isMember) return;
    return watchRoom(seasonId, roomId, setRoom);
  }, [seasonId, roomId, isMember]);
  useEffect(() => {
    if (!isMember) return;
    return watchLines(seasonId, roomId, setLines, () => setLines([]));
  }, [seasonId, roomId, isMember]);

  // New messages: scroll to them, and tell the server this room is being read
  // so it does not buzz the phone for what is already on screen.
  const lastLineId = lines[lines.length - 1]?.id;
  useEffect(() => {
    // The list scrolls and the page does not, so the typing box never leaves the screen.
    list.current?.scrollTo({ top: list.current.scrollHeight });
    if (!user || !isMember || document.visibilityState !== "visible") return;
    const now = Date.now();
    if (now - lastSeen.current < SEEN_EVERY_MS && lastSeen.current !== 0) return;
    lastSeen.current = now;
    void user.getIdToken().then((t) => seenChat(t, seasonId, roomId)).catch(() => {});
  }, [lastLineId, user, isMember, seasonId, roomId]);

  if (!configured) return <Frame seasonId={seasonId} title="No database behind this build" />;
  if (loading || (user && member === undefined)) return <Frame seasonId={seasonId} title="One moment" />;
  if (!user) {
    return (
      <Frame seasonId={seasonId} title="Sign in first">
        <p className="px-4 text-mute">The chats are for the people in this season. Sign in with the account you joined on.</p>
        <p className="mt-4 px-4">
          <Link href="/seasons" className="text-gold underline">
            Sign in
          </Link>
        </p>
      </Frame>
    );
  }
  if (!member) {
    return (
      <Frame seasonId={seasonId} title="Not your room">
        <p className="px-4 text-mute">This room is not one of yours, or it has closed to you.</p>
      </Frame>
    );
  }

  const uid = user.uid;
  const oversight = season ? chatSettings(season).oversight : "nobody";
  const host = season ? getHost(season.setup.hostId) : null;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const title = roomTitle({ kind: member.kind, playerIds: member.roomPlayerIds, tribeId: member.tribeId }, uid, {
    nameOf,
    tribeName: (id) => tribes.find((t) => t.id === id)?.name || undefined,
    hostName: host?.name,
  });
  const closed = (room?.status ?? member.status) !== "open";
  const canWrite = member.access === "write" && !closed;
  const whyNot = closed
    ? "This room is closed. You can read it back, but not add to it."
    : member.oneWay
      ? "Nobody replies here. The host talks; it does not answer."
      : "You can read this room. You cannot post in it.";

  async function send() {
    const body = draft.trim();
    if (!body || sending || !user) return;
    setSending(true);
    try {
      const answer = await sendChat(await user.getIdToken(), seasonId, roomId, body);
      if (answer.ok) {
        setDraft("");
        setNotice(answer.held ? { text: answer.message ?? "That one did not send.", tone: "gold" } : null);
      } else {
        setNotice({ text: answer.message ?? "That did not send.", tone: "fire" });
      }
    } catch {
      setNotice({ text: "No signal. That did not send; try again.", tone: "fire" });
    } finally {
      setSending(false);
    }
  }

  async function report(lineId: string) {
    if (!user) return;
    setReporting(null);
    setReported((r) => ({ ...r, [lineId]: "Sending the report…" }));
    try {
      const answer = await reportChat(await user.getIdToken(), seasonId, roomId, lineId);
      setReported((r) => ({ ...r, [lineId]: answer.message }));
    } catch {
      setReported((r) => ({ ...r, [lineId]: "No signal. The report did not go; try again." }));
    }
  }

  return (
    <Frame seasonId={seasonId} title={title} subtitle={`Who can read this: ${whoCanRead(member, oversight)}`}>
      <ol ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {lines.length === 0 ? (
          <li className="text-center text-sm text-mute">Nothing said here yet.</li>
        ) : null}
        {lines.map((line) => {
          const mine = line.authorId === uid;
          const reportable = !mine && line.status === "sent" && (line.exile || (line.attributed && !NOT_A_PLAYER.includes(line.authorId)));
          return (
            <li key={line.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <p className="flex items-center gap-2 text-[0.7rem] tracking-[0.08em] text-mute">
                {/* Never on the anonymous message from Exile Island: a face would name them. */}
                {!line.exile && line.attributed && !NOT_A_PLAYER.includes(line.authorId) ? (
                  <Face id={line.authorId} name={line.authorName} size="sm" />
                ) : null}
                {mine ? "You" : line.authorName} · {timeOf(line.sentAt)}
              </p>
              <div
                className={`mt-1 max-w-[85%] rounded-2xl px-4 py-2 text-base leading-snug break-words whitespace-pre-wrap ${
                  line.status !== "sent"
                    ? "border border-dashed border-edge text-mute italic"
                    : mine
                      ? "bg-gold text-ink"
                      : line.authorId === "host"
                        ? "border border-gold bg-night-2 text-txt"
                        : "bg-night-2 text-txt"
                }`}
              >
                {line.status === "removed"
                  ? "This message was taken down."
                  : line.status === "held"
                    ? "This message is being looked at."
                    : (
                      <>
                        {line.subject ? <strong className="block text-gold">{line.subject} {/ and /.test(line.subject) ? "have" : "has"} left the island.</strong> : null}
                        {line.headline ? <strong className="block text-gold">{line.headline}</strong> : null}
                        {line.body}
                      </>
                    )}
              </div>
              {reported[line.id] ? (
                <p className="mt-1 max-w-[85%] text-xs text-gold">{reported[line.id]}</p>
              ) : reportable && reporting === line.id ? (
                <div className="mt-1 max-w-[85%] rounded-xl border border-fire bg-night-2 p-3 text-sm">
                  <p className="text-txt">
                    Report this message? It goes to the people who keep the chats safe. Nobody is told who reported it.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => report(line.id)}
                      className="rounded-lg bg-fire px-3 py-1.5 font-semibold text-night"
                    >
                      Report it
                    </button>
                    <button
                      type="button"
                      onClick={() => setReporting(null)}
                      className="rounded-lg border border-edge px-3 py-1.5 text-sand"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : reportable ? (
                <button
                  type="button"
                  onClick={() => setReporting(line.id)}
                  className="mt-0.5 text-xs text-mute underline decoration-dotted hover:text-fire"
                >
                  Report
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="shrink-0 border-t border-edge bg-night px-4 pt-3 pb-4">
        {notice ? (
          <p className={`mb-2 text-sm ${notice.tone === "fire" ? "text-fire" : "text-gold"}`}>{notice.text}</p>
        ) : null}
        {canWrite ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-end gap-2"
          >
            <label className="sr-only" htmlFor="chat-box">
              Message
            </label>
            <textarea
              id="chat-box"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="Say something"
              className="max-h-32 min-h-12 flex-1 resize-none rounded-xl border border-edge bg-night-2 px-3 py-3 text-base text-txt placeholder:text-mute focus:border-gold focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || draft.trim().length === 0}
              className="h-12 rounded-xl bg-fire px-5 font-display text-lg text-night disabled:opacity-50"
            >
              Send
            </button>
          </form>
        ) : (
          <p className="text-sm text-mute">{whyNot}</p>
        )}
        <p className="mt-2 text-[0.7rem] leading-snug text-mute">{safetyLine(oversight)}</p>
      </div>
    </Frame>
  );
}

export function Frame({
  seasonId,
  title,
  subtitle,
  children,
}: {
  seasonId: string;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex h-[calc(100dvh-3.25rem)] w-full max-w-md flex-col">
      <header className="border-b border-edge px-4 py-3">
        <Link href={`/season/${seasonId}/chats`} className="text-sm text-mute hover:text-gold">
          ← All chats
        </Link>
        <h1 className="mt-1 truncate text-3xl text-sand">{title}</h1>
        {subtitle ? <p className="text-xs text-mute">{subtitle}</p> : null}
      </header>
      {children}
    </div>
  );
}
