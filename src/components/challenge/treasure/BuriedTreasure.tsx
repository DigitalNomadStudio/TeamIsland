"use client";

import { useEffect, useState } from "react";
import {
  DIGS_EACH,
  bagIsAway,
  bagsFound,
  pointsAt,
  pretendDig,
  pretendTribe,
  treasureMap,
  treasureWinner,
} from "@/modules/challenge-engine";
import { TreasureGrid } from "./TreasureGrid";

const TIMES = ["Morning", "Lunch", "Night"];
/** Long enough to see what the last dig said before somebody else digs. */
const THINK_MS = 2_600;
/** How good the pretend players are at working it out. Yours are a touch better than theirs. */
const SENSE = { us: 0.7, them: 0.6 };

type Digger = { name: string; how: "you" | "asks" | "alone" };

/** Who digs, in order. You go first each time, and a couple of your tribe ask you where to. */
function order(names: string[]): Digger[] {
  const [a, b, c, d, e] = names;
  const round: Digger[] = [
    { name: "You", how: "you" },
    { name: a, how: "alone" },
    { name: b, how: "asks" },
    { name: c, how: "alone" },
    { name: d, how: "asks" },
    { name: e, how: "alone" },
  ];
  return Array.from({ length: DIGS_EACH }, () => round).flat();
}

const squaresWords = (n: number) => `${n} ${n === 1 ? "square" : "squares"} away`;

/**
 * Buried Treasure with a pretend tribe and pretend rivals, a whole day in a few minutes.
 * The map and the numbers are the real ones. Only the other players are made up.
 */
export function BuriedTreasure({ seed, names, recap }: { seed: string; names: string[]; recap: string }) {
  const [day] = useState(() => {
    const diggers = order(names);
    const ours = treasureMap(`${seed}:us`, diggers.length);
    const theirs = treasureMap(`${seed}:them`, diggers.length);
    return { diggers, ours, theirFinds: pretendTribe(theirs, diggers.length, `${seed}:them`, SENSE.them) };
  });
  const { diggers, ours, theirFinds } = day;
  const perTime = diggers.length / DIGS_EACH;

  const [dug, setDug] = useState<number[]>([]);
  /** How many of morning, lunch and night have come round. */
  const [times, setTimes] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  /** A hole somebody tapped, to see where it points. The last one dug if nobody has. */
  const [looking, setLooking] = useState<number | null>(null);

  const bags = ours.bags.length;
  const at = dug.length;
  const found = bagsFound(ours, dug);
  const theirs = at === 0 ? 0 : theirFinds[at - 1];
  const over = found === bags || theirs === bags || at === diggers.length;
  const waiting = !over && at === times * perTime;
  const now = over || waiting ? null : diggers[at];
  const last = at > 0 ? dug[at - 1] : null;
  const hole = looking ?? last;

  function dig(square: number) {
    setDug((d) => [...d, square]);
    setPicked(null);
    setLooking(null);
  }

  // Somebody in the tribe who doesn't need to be told.
  useEffect(() => {
    if (now?.how !== "alone") return;
    const timer = setTimeout(() => dig(pretendDig(ours, dug, `${seed}:us`, SENSE.us)), THINK_MS);
    return () => clearTimeout(timer);
  }, [now, ours, dug, seed]);

  function tap(square: number) {
    if (dug.includes(square)) {
      setLooking(square);
      setPicked(null);
    } else if (now && now.how !== "alone") setPicked(square === picked ? null : square);
  }

  const score = (
    <div className="mb-3 grid grid-cols-2 gap-2 text-center">
      {[
        { who: "Your tribe", n: found },
        { who: "Other tribe", n: theirs },
      ].map(({ who, n }) => (
        <p key={who} className="rounded-xl border border-edge bg-night-2 py-2 text-sm text-mute">
          {who} <span key={n} className="count-pop inline-block font-bold text-gold">💰 {n}</span> of {bags}
        </p>
      ))}
    </div>
  );

  if (over) {
    const foundAt = (finds: number[]) => finds.slice(0, at).flatMap((n, i) => Array<number>(n - (finds[i - 1] ?? 0)).fill(i + 1));
    const ourFinds = dug.map((_, i) => bagsFound(ours, dug.slice(0, i + 1)));
    const winner = treasureWinner(foundAt(ourFinds), foundAt(theirFinds));
    return (
      <div>
        <div className={`mb-4 rounded-2xl border p-5 text-center ${winner === "them" ? "border-fire/50 bg-fire/10" : "border-gold/50 bg-gold/10"}`}>
          <p className="font-display text-3xl text-sand">
            {winner === "us" ? "Your tribe wins!" : winner === "them" ? "They got you" : "Dead level"}
          </p>
          <p className="mt-2 text-txt">{`You found ${found} of ${bags}. They found ${theirs}.`}</p>
          <p className="mt-1 text-sm text-mute">In a season, the tribe that loses goes to council.</p>
        </div>
        <TreasureGrid map={ours} dug={dug} showBags />
        <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The host&apos;s recap</p>
          <p className="mt-2 text-lg text-txt">{recap}</p>
        </div>
      </div>
    );
  }

  const away = hole === null ? null : bagIsAway(ours, hole, dug);
  const lastName = at > 0 ? diggers[at - 1].name : "";
  const says =
    hole === null
      ? `${bags} bags are buried here. Find them before the other tribe does.`
      : away === 0
        ? `${looking === null ? `${lastName} found a bag!` : "That was a bag."} Tap any number to see where the next one could be.`
        : `${squaresWords(away as number)}. It's under one of the lit squares.`;

  /** What the tribe has been saying, newest at the bottom. */
  const chat = dug.map((square, i) => {
    const then = dug.slice(0, i + 1);
    const n = bagIsAway(ours, square, then);
    return { who: diggers[i].name, text: n === 0 ? "Got one! 💰" : `${squaresWords(n as number)}.` };
  });
  if (now?.how === "asks") chat.push({ who: now.name, text: "Where should I dig?" });

  return (
    <div>
      {score}
      <p role="status" className="flex min-h-12 items-center justify-center text-center font-semibold text-sand">
        {says}
      </p>
      <div className="mt-2">
        <TreasureGrid map={ours} dug={dug} lit={hole === null ? [] : pointsAt(ours, hole, dug)} picked={picked ?? hole ?? undefined} onTap={tap} />
      </div>
      {/* Stays in reach of a thumb: the map is most of a phone screen by itself. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-2 bg-night px-4 py-2">
        {waiting ? (
          <button type="button" onClick={() => setTimes(times + 1)} className="w-full rounded-full bg-fire py-4 font-semibold text-night">
            {times === 1 ? "Skip to lunch for more digs" : "Skip to tonight for the last digs"}
          </button>
        ) : now?.how === "alone" ? (
          <p className="py-4 text-center text-mute">{now.name} is digging…</p>
        ) : (
          <button
            type="button"
            disabled={picked === null}
            onClick={() => picked !== null && dig(picked)}
            className="w-full rounded-full border border-gold py-4 font-semibold text-gold enabled:border-fire enabled:bg-fire enabled:text-night"
          >
            {picked !== null
              ? now?.how === "asks" ? `Tell ${now.name} to dig here` : "Dig here"
              : now?.how === "asks" ? `Tap a square for ${now.name}` : "Your dig. Tap a square"}
          </button>
        )}
      </div>
      <div className="mt-2 rounded-2xl border border-edge bg-night-2 p-3 text-sm">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Tribe chat · {TIMES[times - 1]}</p>
        <div className="mt-1 flex min-h-16 flex-col justify-end">
          {chat.slice(-3).map((m, i) => (
            <p key={`${chat.length}-${i}`} className="text-txt">
              <span className="font-semibold text-sand">{m.who}:</span> {m.text}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
