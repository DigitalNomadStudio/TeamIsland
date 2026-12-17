"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { nowMs } from "@/modules/game-core";
import { saveMark, useMarks } from "./marks";
import { SUITS, nextToPlay, spokenTime, type Suits } from "./ten";

/** Sits under a challenge being tried out: who it suits, and anything worth saying. */
export function MarkPanel({ id }: { id: string }) {
  const marks = useMarks();
  const mark = marks[id];
  const openedAt = useRef<number | null>(null);
  useEffect(() => {
    openedAt.current = nowMs();
  }, [id]);

  function choose(suits: Suits) {
    // The first mark sets the time. Changing your mind later doesn't.
    const seconds =
      mark?.seconds ?? (openedAt.current === null ? undefined : Math.round((nowMs() - openedAt.current) / 1000));
    saveMark(id, { suits, seconds });
  }

  const next = nextToPlay(marks, id);

  return (
    <section className="mx-auto w-full max-w-md px-4 pb-16">
      <div className="rounded-2xl border border-gold/40 bg-night-2 p-5">
        <h2 className="text-xl text-gold">Who does it suit?</h2>
        <p className="mt-1 text-sm text-mute">Play it first, then mark it. You can change your mind.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {SUITS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={mark?.suits === s}
              onClick={() => choose(s)}
              className={`min-h-12 rounded-full border px-3 py-2 font-semibold last:col-span-2 ${
                mark?.suits === s ? "border-gold bg-gold text-night" : "border-edge text-txt"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <label className="mt-5 block text-sm text-mute">
          Anything to say about it?
          <textarea
            value={mark?.note ?? ""}
            onChange={(e) => saveMark(id, { note: e.target.value })}
            rows={3}
            maxLength={500}
            className="mt-2 w-full rounded-xl border border-edge bg-night p-3 text-base text-txt"
          />
        </label>
        {mark?.suits ? (
          <>
            <p className="mt-3 text-sm text-mute">
              Saved on this phone.
              {mark.seconds === undefined ? null : ` You took ${spokenTime(mark.seconds)}, reading included.`}
            </p>
            <Link
              href={next ? `/try/${next.id}` : "/try"}
              className="mt-4 block rounded-full bg-fire py-4 text-center font-semibold text-night"
            >
              {next ? "Next challenge" : "Back to the list"}
            </Link>
          </>
        ) : null}
      </div>
    </section>
  );
}
