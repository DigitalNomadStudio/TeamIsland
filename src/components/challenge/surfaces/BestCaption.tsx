"use client";

import { useState } from "react";
import { CAPTION_POINTS, captionProblem, captionScores, seededOrder } from "@/modules/challenge-engine";
import { CaptionPicture } from "../CaptionPicture";
import type { SurfaceResult } from "../ChallengePlay";
import { CAPTION_SCENES, DEMO_CAPTIONS } from "../demoGroup";
import { SurfaceDone } from "./SurfaceDone";

const ME = "you";

/**
 * Best Caption, with pretend players. You write one, pick your three favourites of
 * theirs without seeing names, and they do the same with yours in the pile. Their picks
 * are drawn at random, because nobody is there to laugh.
 */
export function BestCaption({
  seed,
  twistId,
  names,
  onDone,
}: {
  seed: string;
  twistId?: string;
  names: string[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [scores, setScores] = useState<Record<string, number> | null>(null);

  const most = CAPTION_POINTS.length;
  const scene = seededOrder([...CAPTION_SCENES], `${seed}:scene`)[0];
  const theirs = names.map((name, i) => ({ name, caption: DEMO_CAPTIONS[scene][i] }));
  const pile = seededOrder(theirs, `${seed}:pile`);

  function send() {
    const why = captionProblem(text, twistId, names);
    setProblem(why);
    if (why) return;
    setSent(true);
    window.scrollTo(0, 0);
  }

  function pick(name: string) {
    setPicks((was) => {
      if (was.includes(name)) return was.filter((n) => n !== name);
      return was.length < most ? [...was, name] : was;
    });
  }

  function count() {
    const everyone = [ME, ...names];
    const ballots: Record<string, string[]> = { [ME]: picks };
    for (const voter of names) {
      const others = everyone.filter((id) => id !== voter);
      ballots[voter] = seededOrder(others, `${seed}:${voter}`).slice(0, most);
    }
    setScores(captionScores(everyone, ballots));
    window.scrollTo(0, 0);
  }

  if (scores) {
    const all = [{ name: ME, caption: text.trim() }, ...theirs].sort((a, b) => scores[b.name] - scores[a.name]);
    const { [ME]: score, ...rivals } = scores;
    return (
      <SurfaceDone
        heading={`${score} ${score === 1 ? "point" : "points"}`}
        tone="gold"
        onSubmit={() => onDone({ score, rivals })}
      >
        <p className="text-sm">Now everybody finds out who wrote what.</p>
        <ul className="mt-4 space-y-2 text-left">
          {all.map((c) => (
            <li key={c.name} className={`flex gap-3 rounded-xl px-3 py-2 ${c.name === ME ? "bg-gold/15" : "bg-night/50"}`}>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sand">{c.caption}</span>
                <span className="text-sm text-mute">{c.name === ME ? "You" : c.name}</span>
              </span>
              <span className="font-semibold text-gold tabular-nums">{scores[c.name]}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-mute">The pretend players picked at random, so don&apos;t take it to heart.</p>
      </SurfaceDone>
    );
  }

  if (!sent) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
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
      </form>
    );
  }

  const left = most - picks.length;
  return (
    <div>
      <CaptionPicture scene={scene} />
      <p className="mt-4 text-txt">
        Everybody&apos;s captions are in. Tap your favourite first, then your second and third.
      </p>
      <ul className="mt-4 space-y-2">
        {pile.map((c) => {
          const place = picks.indexOf(c.name);
          return (
            <li key={c.name}>
              <button
                type="button"
                aria-pressed={place >= 0}
                onClick={() => pick(c.name)}
                className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left ${
                  place >= 0 ? "border-gold bg-gold/15 text-sand" : "border-edge bg-night-2 text-txt"
                }`}
              >
                <span className="flex-1">{c.caption}</span>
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
        onClick={count}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-50"
      >
        {left > 0 ? `Pick ${left} more` : "Count the votes"}
      </button>
      <p className="mt-3 text-center text-sm text-mute">
        Three points for a first, two for a second, one for a third. Tap again to change your mind.
      </p>
    </div>
  );
}
