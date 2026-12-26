"use client";

/**
 * Digging on the beach for your own shell, and cracking it open. The Try it page and a real
 * season both use this. What is in the shell is handed in, because in a season only the server knows.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { type BandanaColour, type Find } from "@/modules/challenge-engine";
import { Beach, SPOTS } from "./Beach";
import { BANDANAS, BigBandana, Shell } from "./Shell";
import { startBeachSounds, type BeachSounds } from "./sounds";

/** The sand flies for this long before anything comes up. */
const DIG_MS = 650;
/** How often one of the other players digs somewhere, and how many of them you see do it. */
const OTHERS_MS = 2_400;
const OTHERS_SEEN = 11;
/** Taps on your shell before it opens. */
const TAPS = 3;

type Stage = "hunt" | "found" | "open";

function buzz(pattern: number | number[]) {
  navigator.vibrate?.(pattern);
}

function wordsFor(find: Find | undefined): string {
  if (!find) return "Your shell is buried here somewhere. Dig!";
  if (find.kind === "theirs") return `That's ${find.name}'s shell. It won't open for you.`;
  if (find.kind === "junk") return find.what;
  return find.kind === "yours" ? "That's your name on it!" : "Nothing but sand.";
}

export function ShellHunt({
  finds,
  colour,
  label = "YOU",
  opened = false,
  onFound,
  onOpen,
  children,
}: {
  finds: Find[];
  /** What is in their shell. Missing until the server has said. */
  colour?: BandanaColour;
  label?: string;
  /** They dug it up on an earlier visit, so go straight to the bandana. */
  opened?: boolean;
  onFound?: () => void;
  /** They cracked it, and the bandana is out. */
  onOpen?: () => void;
  /** Under the bandana, once it is out. */
  children?: ReactNode;
}) {
  const mine = colour && BANDANAS[colour];

  const [stage, setStage] = useState<Stage>(opened ? "open" : "hunt");
  const [yours, setYours] = useState<number[]>([]);
  const [theirs, setTheirs] = useState<number[]>([]);
  const [digging, setDigging] = useState<number>();
  const [taps, setTaps] = useState(0);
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
        onFound?.();
      }
    }, DIG_MS);
    return () => clearTimeout(timer);
  }, [digging, finds, yours, onFound]);

  // Everybody else on the beach, digging while you are.
  useEffect(() => {
    if (stage !== "hunt" || digging !== undefined || theirs.length >= OTHERS_SEEN) return;
    const timer = setTimeout(() => {
      const free = SPOTS.map((_, i) => i).filter((i) => !yours.includes(i) && !theirs.includes(i));
      setTheirs([...theirs, free[(theirs.length * 7 + finds.length) % free.length]]);
    }, OTHERS_MS);
    return () => clearTimeout(timer);
  }, [stage, digging, yours, theirs, finds]);

  function crack() {
    const next = taps + 1;
    sounds.current?.crack();
    buzz(25);
    setTaps(Math.min(next, TAPS));
    // Already cracked right through, and waiting on the phone to hear what is inside.
    if (next < TAPS || !mine) return;
    sounds.current?.drum();
    buzz([60, 40, 160]);
    setStage("open");
    onOpen?.();
  }

  function hush() {
    sounds.current?.stop();
    sounds.current = quiet ? startBeachSounds() : null;
    setQuiet(!quiet);
  }

  const last = yours.length > 0 ? finds[yours.length - 1] : undefined;
  const status =
    stage === "open" && mine
      ? `You're ${mine.name}! Don't tell anybody yet.`
      : stage === "found"
        ? taps < TAPS
          ? "That's your name on it! Tap it till it cracks."
          : mine
            ? "One more tap!"
            : "It's nearly open…"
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
                stage === "open" && mine
                  ? `radial-gradient(circle at 50% 48%, #fff6dc 12%, ${mine.light} 42%, ${mine.main} 62%, ${mine.dark})`
                  : "radial-gradient(circle at 50% 45%, rgb(255 193 66 / 0.35), rgb(18 15 11 / 0.85) 70%)",
            }}
          >
            {stage === "found" ? (
              <button type="button" onClick={crack} aria-label="Crack your shell open" className="touch-manipulation p-6">
                <span key={taps} className={`flex flex-col items-center ${taps === 0 ? "find-up" : "shell-knock"}`}>
                  <Shell cracks={taps} className="w-64 drop-shadow-2xl" />
                  <span className="relative -mt-3 rounded-lg border-2 border-ink bg-sand px-5 py-1 text-2xl font-bold text-ink shadow-lg">{label}</span>
                </span>
              </button>
            ) : colour ? (
              <div className="bandana-out">
                <BigBandana colour={colour} className="w-64 drop-shadow-2xl" />
              </div>
            ) : null}
          </div>
        )}
      </div>
      {stage === "open" && mine ? (
        <>
          {opened ? null : (
            <div className="screen-flash pointer-events-none fixed inset-0 z-40" style={{ backgroundColor: mine.main }} />
          )}
          {children}
        </>
      ) : null}
    </div>
  );
}
