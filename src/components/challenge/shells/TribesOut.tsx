"use client";

/** Three, two, one, and both tribes at once. */
import { useEffect, useState } from "react";
import type { BandanaColour } from "@/modules/challenge-engine";
import { BANDANAS, BigBandana, Head } from "./Shell";

const COUNT_MS = 900;

export function CountIn({ onDone }: { onDone: () => void }) {
  const [count, setCount] = useState(3);
  useEffect(() => {
    const timer = setTimeout(() => (count > 1 ? setCount(count - 1) : onDone()), COUNT_MS);
    return () => clearTimeout(timer);
  }, [count, onDone]);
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

export function BothTribes({ mine, tribes }: { mine: BandanaColour; tribes: Record<BandanaColour, { id: string; name: string; me: boolean }[]> }) {
  return (
    <>
      <p className="text-center font-display text-3xl text-sand">{`You're in ${BANDANAS[mine].tribe}!`}</p>
      <div className="-mx-4 mt-4 grid grid-cols-2 gap-3 overflow-x-clip px-4">
        {(["red", "blue"] as BandanaColour[]).map((colour) => {
          const { tribe, name, main, dark } = BANDANAS[colour];
          return (
            <section
              key={colour}
              className={`tribe-in-${colour} overflow-hidden rounded-2xl border-2 bg-night-2`}
              style={{ borderColor: main }}
            >
              <div className="p-3 text-center" style={{ background: `linear-gradient(160deg, ${main}, ${dark})` }}>
                <BigBandana colour={colour} className="mx-auto w-20 drop-shadow-lg" />
                <h2 className="mt-1 text-3xl text-white">{tribe}</h2>
                <p className="text-sm text-white">{`${tribes[colour].length} in ${name}`}</p>
              </div>
              <ul className="space-y-1.5 p-2.5">
                {tribes[colour].map((p) => (
                  <li key={p.id} className={`flex items-center gap-2 ${p.me ? "font-bold text-gold" : "text-txt"}`}>
                    <Head name={p.name} colour={colour} />
                    <span className="min-w-0 break-words">{p.name}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
