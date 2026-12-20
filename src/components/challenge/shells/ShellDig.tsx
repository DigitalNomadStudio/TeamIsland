"use client";

import { useEffect, useRef, useState } from "react";
import { dealBandanas, shellHunt, type BandanaColour, type Find } from "@/modules/challenge-engine";
import { Beach, SPOTS } from "./Beach";
import { BANDANAS, BigBandana, Head, Shell } from "./Shell";
import { startBeachSounds, type BeachSounds } from "./sounds";

/** The sand flies for this long before anything comes up. */
const DIG_MS = 650;
/** How often one of the pretend players digs somewhere, and how many of them you see do it. */
const OTHERS_MS = 2_400;
const OTHERS_SEEN = 11;
/** Taps on your shell before it opens. */
const TAPS = 3;
const COUNT_MS = 900;

const ME = "You";
/** With the pretend players every challenge has, enough to make twenty of you. */
const MORE = ["Marcus", "Ana", "Kev", "Lily", "Omar", "Beth", "Sunny", "Callum", "Noor", "Pete", "Gwen", "Ravi"];

type Stage = "hunt" | "found" | "open" | "count" | "tribes";

function buzz(pattern: number | number[]) {
  navigator.vibrate?.(pattern);
}

function wordsFor(find: Find | undefined): string {
  if (!find) return "Your shell is buried here somewhere. Dig!";
  if (find.kind === "theirs") return `That's ${find.name}'s shell. It won't open for you.`;
  if (find.kind === "junk") return find.what;
  return find.kind === "yours" ? "That's your name on it!" : "Nothing but sand.";
}

/** Shell Dig with nineteen pretend players: the hunt, your bandana, and both tribes at once. */
export function ShellDig({ seed, names, recap }: { seed: string; names: string[]; recap: string }) {
  const [day] = useState(() => {
    const others = [...names, ...MORE];
    return { others, finds: shellHunt(seed, others), deal: dealBandanas(seed, [ME, ...others]) };
  });
  const { others, finds, deal } = day;
  const mine = BANDANAS[deal[ME]];

  const [stage, setStage] = useState<Stage>("hunt");
  const [yours, setYours] = useState<number[]>([]);
  const [theirs, setTheirs] = useState<number[]>([]);
  const [digging, setDigging] = useState<number>();
  const [taps, setTaps] = useState(0);
  const [count, setCount] = useState(3);
  const [quiet, setQuiet] = useState(false);

  const sounds = useRef<BeachSounds | null>(null);
  useEffect(() => () => {
    sounds.current?.stop();
    sounds.current = null;
  }, []);

  // The whole beach fills a phone, so start with it in view.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, []);

  function dig(spot: number) {
    if (digging !== undefined || stage !== "hunt") return;
    if (!quiet) sounds.current ??= startBeachSounds();
    sounds.current?.dig();
    buzz(30);
    setDigging(spot);
  }

  // What comes up, once the sand has settled.
  useEffect(() => {
    if (digging === undefined) return;
    const timer = setTimeout(() => {
      const isMine = finds[yours.length].kind === "yours";
      setYours([...yours, digging]);
      setDigging(undefined);
      if (isMine) {
        buzz([40, 60, 40]);
        setStage("found");
      }
    }, DIG_MS);
    return () => clearTimeout(timer);
  }, [digging, finds, yours]);

  // Everybody else on the beach, digging while you are.
  useEffect(() => {
    if (stage !== "hunt" || digging !== undefined || theirs.length >= OTHERS_SEEN) return;
    const timer = setTimeout(() => {
      const free = SPOTS.map((_, i) => i).filter((i) => !yours.includes(i) && !theirs.includes(i));
      setTheirs([...theirs, free[(theirs.length * 7 + finds.length) % free.length]]);
    }, OTHERS_MS);
    return () => clearTimeout(timer);
  }, [stage, digging, yours, theirs, finds]);

  useEffect(() => {
    if (stage !== "count") return;
    sounds.current?.drum();
    const timer = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else setStage("tribes");
    }, COUNT_MS);
    return () => clearTimeout(timer);
  }, [stage, count]);

  function crack() {
    const next = taps + 1;
    sounds.current?.crack();
    buzz(25);
    setTaps(next);
    if (next < TAPS) return;
    sounds.current?.drum();
    buzz([60, 40, 160]);
    setStage("open");
  }

  function hush() {
    sounds.current?.stop();
    sounds.current = quiet ? startBeachSounds() : null;
    setQuiet(!quiet);
  }

  if (stage === "count") {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-night text-center">
        <div>
          <p className="text-xl text-mute">Everybody&apos;s dug. Here come the tribes.</p>
          <p key={count} role="status" className="count-pop mt-4 font-display text-[9rem] leading-none text-gold">
            {count}
          </p>
        </div>
      </div>
    );
  }

  if (stage === "tribes") {
    const everyone = [ME, ...others];
    return (
      <div>
        <p className="text-center font-display text-3xl text-sand">{`You're in ${mine.tribe}!`}</p>
        <div className="-mx-4 mt-4 grid grid-cols-2 gap-3 overflow-x-clip px-4">
          {(["red", "blue"] as BandanaColour[]).map((colour) => {
            const { tribe, name, main, dark } = BANDANAS[colour];
            const members = everyone.filter((n) => deal[n] === colour);
            return (
              <section
                key={colour}
                className={`tribe-in-${colour} overflow-hidden rounded-2xl border-2 bg-night-2`}
                style={{ borderColor: main }}
              >
                <div className="p-3 text-center" style={{ background: `linear-gradient(160deg, ${main}, ${dark})` }}>
                  <BigBandana colour={colour} className="mx-auto w-20 drop-shadow-lg" />
                  <h2 className="mt-1 text-3xl text-white">{tribe}</h2>
                  <p className="text-sm text-white">{`${members.length} in ${name}`}</p>
                </div>
                <ul className="space-y-1.5 p-2.5">
                  {members.map((n) => (
                    <li key={n} className={`flex items-center gap-2 ${n === ME ? "font-bold text-gold" : "text-txt"}`}>
                      <Head name={n} colour={colour} />
                      {n}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">From the host</p>
          <p className="mt-2 text-lg text-txt">{recap}</p>
        </div>
      </div>
    );
  }

  const last = yours.length > 0 ? finds[yours.length - 1] : undefined;
  const status =
    stage === "open"
      ? `You're ${mine.name}! Don't tell anybody yet.`
      : stage === "found"
        ? "That's your name on it! Tap it till it cracks."
        : digging !== undefined
          ? "Digging…"
          : wordsFor(last);

  return (
    <div ref={top}>
      <div className="mb-2 flex min-h-12 items-center gap-3">
        <p role="status" className="flex-1 text-lg leading-tight font-semibold text-sand">
          {status}
        </p>
        <button
          type="button"
          onClick={hush}
          aria-label={quiet ? "Turn the sound on" : "Turn the sound off"}
          className="press grid size-11 shrink-0 place-items-center rounded-full border border-edge text-lg"
        >
          {quiet ? "🔇" : "🔊"}
        </button>
      </div>
      <div className="relative">
        <Beach
          yours={yours}
          others={theirs}
          digging={digging}
          find={stage === "hunt" && digging === undefined ? last : undefined}
          onDig={stage === "hunt" ? dig : undefined}
        />
        {stage === "hunt" ? null : (
          <div
            className="absolute inset-0 grid place-items-center overflow-hidden rounded-2xl"
            style={{
              background:
                stage === "open"
                  ? `radial-gradient(circle at 50% 48%, #fff6dc 12%, ${mine.light} 42%, ${mine.main} 62%, ${mine.dark})`
                  : "radial-gradient(circle at 50% 45%, rgb(255 193 66 / 0.35), rgb(18 15 11 / 0.85) 70%)",
            }}
          >
            {stage === "found" ? (
              <button type="button" onClick={crack} aria-label="Crack your shell open" className="touch-manipulation p-6">
                <span key={taps} className={`flex flex-col items-center ${taps === 0 ? "find-up" : "shell-knock"}`}>
                  <Shell cracks={taps} className="w-64 drop-shadow-2xl" />
                  <span className="relative -mt-3 rounded-lg border-2 border-ink bg-sand px-5 py-1 text-2xl font-bold text-ink shadow-lg">YOU</span>
                </span>
              </button>
            ) : (
              <div className="bandana-out">
                <BigBandana colour={deal[ME]} className="w-64 drop-shadow-2xl" />
              </div>
            )}
          </div>
        )}
      </div>
      {stage === "open" ? (
        <>
          <div className="screen-flash pointer-events-none fixed inset-0 z-40" style={{ backgroundColor: mine.main }} />
          <button type="button" onClick={() => setStage("count")} className="press mt-3 w-full rounded-full bg-fire py-4 font-semibold text-night">
            Skip to when everybody&apos;s dug
          </button>
        </>
      ) : null}
    </div>
  );
}
