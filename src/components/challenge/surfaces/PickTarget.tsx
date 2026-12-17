"use client";

import { useRef, useState } from "react";
import { TARGET_CHANGES, TARGET_MS, targetCounts, targeted } from "@/modules/challenge-engine";
import { demoPicks, whispers } from "../demoTarget";
import { useCountdown } from "./countdown";

const ME = "you";
/** The practice hour goes by in a minute. */
const PRACTICE_MS = 60_000;
const FASTER = TARGET_MS / PRACTICE_MS;

/**
 * Who's the Target. An hour to scheme, one name each, and then the count. It ends on its
 * own screen rather than a ladder, because nobody wins it. Somebody loses it.
 */
export function PickTarget({ seed, twistId, names, recap }: { seed: string; twistId?: string; names: string[]; recap: string }) {
  const [pick, setPick] = useState<string | null>(null);
  const [changes, setChanges] = useState(0);
  /** What you said back, by who you said it to. */
  const [said, setSaid] = useState<Record<string, string>>({});
  const [shut, setShut] = useState(false);
  const [shown, setShown] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const { leftMs, start, stop } = useCountdown(PRACTICE_MS, close);

  const most = twistId === "A59-t2" ? TARGET_CHANGES : Infinity;
  const stuck = pick !== null && changes >= most;

  function close() {
    stop();
    setShut(true);
    window.scrollTo(0, 0);
  }

  function choose(name: string) {
    if (name === pick || stuck) return;
    if (pick !== null) setChanges(changes + 1);
    setPick(name);
  }

  if (shut) {
    const everyone = [ME, ...names];
    const counts = targetCounts(everyone, { ...demoPicks(ME, names, seed, said), ...(pick ? { [ME]: pick } : {}) });
    // Fewest first, and everybody on the same number together, so the last one read out is the one that matters.
    const steps = [...new Set(Object.values(counts))].sort((a, b) => a - b);
    const marked = targeted(counts);
    const over = shown >= steps.length;

    return (
      <div>
        {over ? (
          <div role="status" className="rounded-2xl border border-fire bg-fire/10 p-5 text-center">
            <p className="text-5xl">🎯</p>
            <p className="mt-2 font-display text-3xl text-sand">
              {marked.includes(ME) ? "The target is on you" : `The target is on ${list(marked)}`}
            </p>
            <p className="mt-2 text-txt">
              {marked.includes(ME)
                ? "You start tonight's tribal council with one vote already against you."
                : `${list(marked)} ${marked.length > 1 ? "start" : "starts"} tonight's tribal council with one vote already against ${marked.length > 1 ? "each of them" : "them"}.`}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-gold/50 bg-gold/10 p-5 text-center">
            <p className="font-display text-2xl text-sand">Time&apos;s up</p>
            <p className="mt-2 text-txt">{pick ? `You picked ${pick}.` : "You didn't pick anybody."} Now for the count.</p>
          </div>
        )}

        <ul className="mt-4 space-y-2">
          {steps
            .slice(0, shown)
            .reverse()
            .map((n) => {
              const who = everyone.filter((id) => counts[id] === n).map((id) => (id === ME ? "You" : id));
              return (
                <li
                  key={n}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${over && n === steps.at(-1) ? "border-fire bg-fire/10" : "border-edge bg-night-2"}`}
                >
                  <span className="flex-1 text-lg text-sand">{list(who)}</span>
                  <span className="text-mute">{n === 0 ? "nobody" : who.length > 1 ? `${n} each` : `${n} ${n === 1 ? "person" : "people"}`}</span>
                </li>
              );
            })}
        </ul>

        {over ? (
          <>
            <p className="mt-5 text-txt">
              The app never says who picked who.{" "}
              {marked.includes(ME) ? "You have until council to talk your way out of it." : "They have until council to work it out."}
            </p>
            <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
              <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The host&apos;s recap</p>
              <p className="mt-2 text-txt">{recap}</p>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShown(shown + 1)}
            className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
          >
            {shown === 0 ? "Show me the count" : "Next"}
          </button>
        )}
      </div>
    );
  }

  if (leftMs === null) {
    return (
      <div ref={top} className="scroll-mt-20">
        <p className="text-lg leading-snug text-txt">
          The clock starts for everybody at once. In a season you&apos;d be talking to real people in the chats.
        </p>
        <p className="mt-3 text-lg leading-snug text-txt">
          Here the hour goes by in a minute, and the pretend players message you. What you say back changes who they pick.
        </p>
        <button
          type="button"
          onClick={() => {
            start();
            top.current?.scrollIntoView({ block: "start" });
          }}
          className="mt-6 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          Start the hour
        </button>
      </div>
    );
  }

  const minutesLeft = Math.ceil((leftMs * FASTER) / 60_000);
  const arrived = whispers(names, seed).filter((w) => 60 - minutesLeft >= w.at);

  return (
    <div ref={top} className="scroll-mt-20">
      <div className="flex items-center justify-between rounded-full border border-edge bg-night-2 px-4 py-2">
        <span className="font-semibold text-gold">{pick ? `🎯 ${pick}` : "Pick your target"}</span>
        <span className="text-mute tabular-nums">{minutesLeft} min left</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {names.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === pick}
            disabled={stuck && name !== pick}
            onClick={() => choose(name)}
            className={`min-h-12 rounded-2xl border px-3 text-lg font-semibold disabled:opacity-40 ${
              name === pick ? "border-fire bg-fire text-night" : "border-edge bg-night-2 text-sand"
            }`}
          >
            {name}
          </button>
        ))}
        <button type="button" onClick={close} className="min-h-12 rounded-2xl px-3 text-sm text-mute underline">
          Skip to the end
        </button>
      </div>
      <p className="mt-2 text-center text-sm text-mute">
        {stuck
          ? "That was your one change. You're stuck with it."
          : most === Infinity
            ? "Change your mind as often as you like."
            : "You can change your mind once."}
      </p>

      <ul aria-live="polite" className="mt-4 space-y-3">
        {arrived.length === 0 ? <li className="text-center text-mute">Quiet so far. It won&apos;t last.</li> : null}
        {arrived.reverse().map((w) => (
          <li key={w.from} className="rounded-2xl border border-edge bg-night-2 p-4">
            <p className="text-sm text-gold">{w.from}, just to you</p>
            <p className="mt-1 text-txt">{w.text}</p>
            {said[w.from] ? (
              <p className="mt-2 text-right text-sand">You: {said[w.from]}</p>
            ) : w.replies.length > 0 ? (
              <div className="mt-3 flex gap-2">
                {w.replies.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSaid((was) => ({ ...was, [w.from]: r }))}
                    className="min-h-11 flex-1 rounded-full border border-gold/60 px-3 font-semibold text-sand"
                  >
                    {r}
                  </button>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function list(words: string[]): string {
  return words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}
