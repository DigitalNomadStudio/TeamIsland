"use client";

import { useEffect, useState } from "react";
import type { PhotoState } from "@/lib/firebase/far-server";

const MISSING: Record<Exclude<PhotoState, "there">, string> = {
  none: "No photo came back.",
  held: "Whoever runs the season looks at this one first. The kilometres are banked.",
  gone: "This photo has been taken down. The kilometres still count.",
};

const frame = "flex aspect-[3/4] max-h-96 w-full items-center justify-center rounded-2xl border border-edge bg-night-2 p-6 text-center text-mute";

/** One photo, fetched when it's wanted, with a way to take it down for anybody who may. */
export function FarPhoto({
  state,
  alt,
  load,
  onTakeDown,
}: {
  state: PhotoState;
  alt: string;
  load: () => Promise<string | null>;
  /** Resolves to a refusal, or null once it has gone. Left out when it isn't theirs to take down. */
  onTakeDown?: () => Promise<string | null>;
}) {
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [gone, setGone] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const wanted = state === "there";

  // Fetched once, when it first shows. State is set from the answer, never synchronously here.
  useEffect(() => {
    if (!wanted) return;
    let stopped = false;
    void (async () => {
      const got = await load().catch(() => null);
      if (stopped) return;
      setImage(got);
      setFailed(!got);
    })();
    return () => {
      stopped = true;
    };
    // `load` is a new function every render, and the photo doesn't change under us.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);

  async function takeDown() {
    if (!onTakeDown) return;
    const refusal = await onTakeDown().catch(() => "No signal. Try again in a moment.");
    setProblem(refusal);
    if (!refusal) setGone(true);
    setAsking(false);
  }

  if (gone || state !== "there") return <p className={frame}>{MISSING[gone || state === "there" ? "gone" : state]}</p>;
  if (failed) return <p className={frame}>The photo wouldn&apos;t load.</p>;
  if (!image) return <p className={frame}>Fetching the photo…</p>;

  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt={alt} className="max-h-88 w-full rounded-2xl border border-edge bg-night-2 object-contain" />
      {problem ? <p className="mt-2 text-sm text-fire">{problem}</p> : null}
      {!onTakeDown ? null : asking ? (
        <div className="mt-3 rounded-2xl border border-edge p-4 text-center">
          <p className="text-txt">Take this photo down for good? The kilometres stay.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setAsking(false)} className="min-h-11 rounded-full border border-edge text-txt">
              Keep it
            </button>
            <button type="button" onClick={() => void takeDown()} className="min-h-11 rounded-full bg-fire font-semibold text-night">
              Take it down
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="mt-2 w-full py-2 text-sm text-mute underline">
          Take this photo down
        </button>
      )}
    </div>
  );
}
