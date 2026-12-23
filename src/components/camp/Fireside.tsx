"use client";

/**
 * Round the fire: your tribe's faces, who is here right now, and the talk, with somewhere
 * to join in without leaving Camp. It is the tribe chat itself, so nothing said here is
 * missed there. Reporting a message and reading back are done in the chat.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import type { CampFire } from "@/modules/camp";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import { MAX_MESSAGE_LENGTH } from "@/modules/messaging";
import type { LineDoc } from "@/lib/firebase/chat-docs";
import { watchLines } from "@/lib/firebase/chats";
import { seenChat, sendChat } from "@/app/season/[id]/chats/actions";
import { Face } from "@/components/faces/Face";

/** Enough to pick up the conversation. The chat has the rest. */
const LINES_HERE = 30;

const timeOf = (iso: string) =>
  new Date(iso).toLocaleString("en-AU", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });

function whoIsHere(names: string[]): string {
  if (names.length === 0) return "Just you at the fire right now.";
  if (names.length > 3) return `${names.length} others are here with you.`;
  const last = names[names.length - 1];
  return names.length === 1 ? `${last} is here with you.` : `${names.slice(0, -1).join(", ")} and ${last} are here with you.`;
}

export function Fireside({ seasonId, user, fire, unread }: { seasonId: string; user: User; fire: CampFire; unread: boolean }) {
  const { roomId, people } = fire;
  const [lines, setLines] = useState<LineDoc[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [inView, setInView] = useState(false);
  const talk = useRef<HTMLOListElement>(null);

  useEffect(
    () => watchLines(seasonId, roomId, setLines, () => setLines([]), LINES_HERE),
    [seasonId, roomId],
  );

  const said = lines.filter((l) => l.status === "sent");
  const latest = said[said.length - 1]?.id;
  useEffect(() => {
    talk.current?.scrollTo({ top: talk.current.scrollHeight });
  }, [latest]);

  // Only read once it has been on the screen. Camp being open further up doesn't count.
  useEffect(() => {
    if (!talk.current) return;
    const watcher = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.5 });
    watcher.observe(talk.current);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    if (!inView || !unread || document.visibilityState !== "visible") return;
    void user.getIdToken().then((t) => seenChat(t, seasonId, roomId)).catch(() => undefined);
  }, [inView, unread, latest, user, seasonId, roomId]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const answer = await sendChat(await user.getIdToken(), seasonId, roomId, body);
      if (answer.ok) setDraft("");
      setNotice(answer.ok && !answer.held ? null : (answer.message ?? "That one did not send."));
    } catch {
      setNotice("No signal. That did not send; try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="fireside" className="overflow-hidden rounded-3xl border-2 border-edge bg-night-2">
      <div className="fireside px-4 pt-4 pb-4 text-center">
        <h2 id="fireside" className="text-3xl text-sand">
          Round the fire
        </h2>
        <p className="text-sm text-txt" role="status">
          {whoIsHere(people.filter((p) => p.here && p.id !== user.uid).map((p) => p.name))}
        </p>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-2 gap-y-3">
          {people.map((p) => (
            <li key={p.id} className="flex w-14 flex-col items-center">
              <span className={`relative rounded-full ${p.here ? "at-fire" : "opacity-45"}`}>
                <Face id={p.id} name={p.name} />
              </span>
              <span className={`mt-1 w-full truncate text-xs ${p.here ? "font-semibold text-gold" : "text-mute"}`}>
                {p.id === user.uid ? "You" : p.name}
                {p.here && p.id !== user.uid ? <span className="sr-only">, here now</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <ol ref={talk} className="max-h-80 min-h-24 space-y-3 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
        {said.length === 0 ? <li className="py-4 text-center text-mute">Nobody has said anything yet. Go on, say g’day.</li> : null}
        {said.map((line) => {
          const mine = line.authorId === user.uid;
          const host = line.authorId === "host";
          return (
            <li key={line.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
              {mine || host ? null : <Face id={line.authorId} name={line.authorName} size="sm" />}
              <div className={`flex min-w-0 max-w-[82%] flex-col ${mine ? "items-end" : "items-start"}`}>
                <p className="text-xs text-mute">
                  {mine ? "You" : line.authorName} · {timeOf(line.sentAt)}
                </p>
                <p
                  className={`mt-0.5 max-w-full rounded-2xl px-3.5 py-2 leading-snug break-words whitespace-pre-wrap ${
                    mine ? "bg-gold text-ink" : host ? "border border-gold text-txt" : "bg-edge text-txt"
                  }`}
                >
                  {line.headline ? <strong className="block text-gold">{line.headline}</strong> : null}
                  {line.body}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-edge px-4 pt-3 pb-4">
        {notice ? (
          <p role="alert" className="mb-2 text-sm text-fire">
            {notice}
          </p>
        ) : null}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="flex gap-2"
        >
          <label className="sr-only" htmlFor="fireside-box">
            Say something to your tribe
          </label>
          <input
            id="fireside-box"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Say something"
            autoComplete="off"
            className="h-12 min-w-0 flex-1 rounded-xl border border-edge bg-night px-3 text-base text-txt placeholder:text-mute focus:border-gold focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || draft.trim().length === 0}
            className="h-12 shrink-0 rounded-xl bg-fire px-5 font-display text-lg text-night disabled:opacity-50"
          >
            Send
          </button>
        </form>
        <p className="mt-2 text-xs leading-snug text-mute">
          Who can read this: {fire.readBy}.{" "}
          <Link href={`/season/${seasonId}/chats/${encodeURIComponent(roomId)}`} className="text-gold underline">
            Read back or report a message
          </Link>
        </p>
      </div>
    </section>
  );
}
