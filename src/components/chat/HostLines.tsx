"use client";

/**
 * What the host has said, oldest first. The one thing here that a player wrote is the
 * weekly message from Exile Island, so that is the one thing that can be reported.
 */
import { useState, type Ref } from "react";
import type { User } from "firebase/auth";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import type { LineDoc } from "@/lib/firebase/chat-docs";
import { reportChat } from "@/app/season/[id]/chats/actions";

function timeOf(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

export function HostLines({
  ref,
  lines,
  isPrivate,
  user,
  seasonId,
}: {
  ref?: Ref<HTMLOListElement>;
  lines: LineDoc[];
  /** Said to this player only, rather than to everybody. */
  isPrivate: (line: LineDoc) => boolean;
  user: User;
  seasonId: string;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  const [reported, setReported] = useState<Record<string, string>>({});

  async function report(line: LineDoc) {
    setAsking(null);
    setReported((r) => ({ ...r, [line.id]: "Sending the report…" }));
    try {
      const answer = await reportChat(await user.getIdToken(), seasonId, line.roomId, line.id);
      setReported((r) => ({ ...r, [line.id]: answer.message }));
    } catch {
      setReported((r) => ({ ...r, [line.id]: "No signal. The report did not go; try again." }));
    }
  }

  return (
    <ol ref={ref} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
      {lines.length === 0 ? <li className="text-center text-sm text-mute">Nothing said here yet.</li> : null}
      {lines.map((line) => (
        <li key={line.id} className="flex flex-col items-start">
          <p className="text-[0.7rem] tracking-[0.08em] text-mute">
            {line.authorName} · {timeOf(line.sentAt)}
            {isPrivate(line) ? <span className="text-gold"> · only you can see this</span> : null}
          </p>
          <div
            className={`mt-1 max-w-[85%] rounded-2xl border bg-night-2 px-4 py-2 text-base leading-snug break-words whitespace-pre-wrap ${
              line.status === "sent" ? "border-gold text-txt" : "border-dashed border-edge text-mute italic"
            }`}
          >
            {line.status === "removed" ? (
              "This message was taken down."
            ) : line.status === "held" ? (
              "This message is being looked at."
            ) : (
              <>
                {line.subject ? (
                  <strong className="block text-gold">
                    {line.subject} {/ and /.test(line.subject) ? "have" : "has"} left the island.
                  </strong>
                ) : null}
                {line.headline ? <strong className="block text-gold">{line.headline}</strong> : null}
                {line.body}
              </>
            )}
          </div>
          {reported[line.id] ? (
            <p className="mt-1 max-w-[85%] text-xs text-gold">{reported[line.id]}</p>
          ) : !line.exile || line.status !== "sent" ? null : asking === line.id ? (
            <div className="mt-1 max-w-[85%] rounded-xl border border-fire bg-night-2 p-3 text-sm">
              <p className="text-txt">
                Report this message? It goes to the people who keep the chats safe. Nobody is told who reported it.
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => void report(line)} className="rounded-lg bg-fire px-3 py-1.5 font-semibold text-night">
                  Report it
                </button>
                <button type="button" onClick={() => setAsking(null)} className="rounded-lg border border-edge px-3 py-1.5 text-sand">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAsking(line.id)}
              className="mt-0.5 text-xs text-mute underline decoration-dotted hover:text-fire"
            >
              Report
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}
