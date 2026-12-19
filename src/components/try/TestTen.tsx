"use client";

import { useState } from "react";
import Link from "next/link";
import { getChallenge } from "@/modules/challenge-engine";
import { useMarks } from "./marks";
import { IN_PLAY, TEN, isAside, marksMessage, type Mark, type TenItem } from "./ten";

const nameOf = (id: string) => getChallenge(id)?.name ?? id;

/** One challenge in the list. A number means it's one we're going through. */
function Card({ item: t, number, mark }: { item: TenItem; number?: number; mark?: Mark }) {
  const challenge = getChallenge(t.id);
  if (!challenge) return null;
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-2xl text-sand">
          {number === undefined ? "" : `${number}. `}
          {challenge.name}
        </h2>
        <span className="mt-1 shrink-0 text-xs text-mute">{challenge.minutes.typical} min</span>
      </div>
      <p className="mt-2 text-sm leading-snug text-txt">{challenge.copy.brief}</p>
      <p className="mt-2 text-sm text-mute">{t.decidedBy}</p>
      <p className={`mt-3 text-sm font-semibold ${t.ready ? "text-fire" : "text-mute"}`}>
        {mark?.suits ? `Marked: ${mark.suits}` : t.ready ? "Play it" : "Being built"}
      </p>
    </>
  );
  return (
    <li className={number === undefined ? "opacity-70" : ""}>
      {t.ready ? (
        <Link
          href={`/try/${t.id}`}
          className={`block rounded-2xl border bg-night-2 p-5 ${mark?.suits ? "border-leaf/50" : "border-edge"}`}
        >
          {body}
        </Link>
      ) : (
        <div className="rounded-2xl border border-edge/60 bg-night-2/50 p-5 opacity-70">{body}</div>
      )}
    </li>
  );
}

/** All of them in order, each with its mark, and one button to send the marks back. */
export function TestTen() {
  const marks = useMarks();
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const done = IN_PLAY.filter((t) => marks[t.id]?.suits).length;
  const message = marksMessage(marks, nameOf);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-4xl text-sand">Challenges to try</h1>
      <p className="mt-3 text-txt">
        Play one, see how it was scored, then say who it suits. Pretend players fill in for the rest of the group.
      </p>
      <p className="mt-2 text-sm text-mute">{done} of {IN_PLAY.length} marked</p>

      <ol className="mt-6 space-y-3">
        {IN_PLAY.map((t, i) => (
          <Card key={t.id} item={t} number={i + 1} mark={marks[t.id]} />
        ))}
      </ol>

      <h2 className="mt-10 text-2xl text-gold">Put aside for now</h2>
      <p className="mt-2 text-sm text-mute">Possibles. No season gets these until we bring them back.</p>
      <ul className="mt-4 space-y-3">
        {TEN.filter(isAside).map((t) => (
          <Card key={t.id} item={t} mark={marks[t.id]} />
        ))}
      </ul>

      {done > 0 ? (
        <div className="mt-8">
          <button
            type="button"
            onClick={() => void copy()}
            className="w-full rounded-full bg-fire py-4 font-semibold text-night"
          >
            Copy my marks
          </button>
          <p role="status" className="mt-3 text-center text-sm text-mute">
            {copied === "yes"
              ? "Copied. Now paste them into our chat."
              : copied === "no"
                ? "Your phone won't let me copy. Press and hold the text below instead."
                : "Then paste them into our chat."}
          </p>
          {copied === "no" ? (
            <pre className="mt-3 rounded-xl border border-edge p-3 text-sm whitespace-pre-wrap text-txt select-all">
              {message}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
