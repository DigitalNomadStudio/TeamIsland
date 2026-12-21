"use client";

import { useState } from "react";
import { CAPTION_POINTS, captionProblem, picksNeeded, seededOrder, type CaptionShown } from "@/modules/challenge-engine";
import { CaptionPicture } from "../CaptionPicture";
import type { SurfaceResult } from "../ChallengePlay";
import { CAPTION_SCENES } from "../demoGroup";

/**
 * Best Caption in a real season. Part one, you write yours. Part two, once the
 * captions have shut, you pick your favourites from everybody else's, with no
 * names on them. The server checks the twist again, with the real names.
 */
export function LiveCaption({
  seed,
  twistId,
  part,
  captions,
  onDone,
}: {
  seed: string;
  twistId?: string;
  part: "one" | "two";
  /** Part two: everybody's but yours. */
  captions: CaptionShown[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const scene = seededOrder([...CAPTION_SCENES], `${seed}:scene`)[0];
  const need = picksNeeded(captions.length);

  if (part === "one") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const why = captionProblem(text, twistId, []);
          setProblem(why);
          if (!why) onDone({ score: 0, answer: { kind: "caption", text } });
        }}
      >
        <CaptionPicture scene={scene} />
        <label htmlFor="caption" className="mt-5 block text-sm text-txt">
          Your caption
        </label>
        <textarea
          id="caption"
          rows={2}
          maxLength={100}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-2 w-full rounded-xl border border-edge bg-night p-3 text-lg text-txt"
        />
        {problem ? (
          <p role="status" className="mt-2 text-sm text-fire">
            {problem}
          </p>
        ) : null}
        <button type="submit" className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Send my caption
        </button>
        <p className="mt-3 text-center text-sm text-mute">
          Captions shut halfway to the deadline. Then everybody picks their favourites, with no names on.
        </p>
      </form>
    );
  }

  function pick(id: string) {
    setPicks((was) => (was.includes(id) ? was.filter((p) => p !== id) : was.length < need ? [...was, id] : was));
  }

  const left = need - picks.length;
  return (
    <div>
      <p className="font-display text-2xl text-sand">Part two. Your favourites</p>
      <div className="mt-3">
        <CaptionPicture scene={scene} />
      </div>
      <p className="mt-4 text-txt">
        {need === 1 ? "Tap your favourite." : "Tap your favourite first, then the next."} Yours isn&apos;t here, and
        nobody&apos;s name is.
      </p>
      <ul className="mt-4 space-y-2">
        {captions.map((c) => {
          const place = picks.indexOf(c.id);
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-pressed={place >= 0}
                onClick={() => pick(c.id)}
                className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left ${
                  place >= 0 ? "border-gold bg-gold/15 text-sand" : "border-edge bg-night-2 text-txt"
                }`}
              >
                <span className="flex-1 break-words">{c.text}</span>
                {place >= 0 ? (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gold font-semibold text-night">
                    {place + 1}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={left > 0}
        onClick={() => onDone({ score: 0, answer: { kind: "caption", picks } })}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-50"
      >
        {left > 0 ? `Pick ${left} more` : "Send my favourites"}
      </button>
      <p className="mt-3 text-center text-sm text-mute">
        {CAPTION_POINTS.slice(0, need).join(", ")} points, best first. Tap again to change your mind.
      </p>
    </div>
  );
}
