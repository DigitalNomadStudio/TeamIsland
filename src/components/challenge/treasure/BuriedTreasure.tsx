"use client";

import { useEffect, useState } from "react";
import {
  DIGS_EACH,
  bagsFound,
  clueFrom,
  pretendDig,
  pretendTribe,
  squareName,
  stillOpen,
  treasureMap,
  treasureWinner,
  type Clue,
  type Tip,
} from "@/modules/challenge-engine";
import { ARROWS, TreasureGrid } from "./TreasureGrid";

const TIMES = ["Morning", "Lunch", "Night"];
/** Long enough to read what the last one said before somebody else digs. */
const THINK_MS = 3_200;
/** How often the pretend players read their messages before they dig. */
const HEARD = { us: 0.9, them: 0.85 };

type Digger = { name: string; how: "you" | "asks" | "alone" };

/** Who digs, in order. You go first each time, so there is always somebody after you to tell. */
function order(names: string[]): Digger[] {
  const [a, b, c, d, e] = names;
  return [
    { name: "You", how: "you" },
    { name: a, how: "alone" },
    { name: b, how: "asks" },
    { name: c, how: "alone" },
    { name: d, how: "asks" },
    { name: e, how: "alone" },
  ];
}

const pointing = (clue: Clue) => `${clue.away} away, ${clue.way} ${ARROWS[clue.way]}`;

function listed(squares: string[]): string {
  return squares.length < 2 ? squares.join("") : `${squares.slice(0, -1).join(", ")} or ${squares[squares.length - 1]}`;
}

/**
 * Buried Treasure with a pretend tribe and pretend rivals, a whole day in a few minutes.
 * Only you see your clue, and it's no good to you, so you send a mate. They do the same.
 */
export function BuriedTreasure({ seed, names, recap }: { seed: string; names: string[]; recap: string }) {
  const [day] = useState(() => {
    const tribe = order(names);
    const digs = tribe.length * DIGS_EACH;
    return {
      tribe,
      digs,
      ours: treasureMap(`${seed}:us`, digs),
      theirFinds: pretendTribe(treasureMap(`${seed}:them`, digs), tribe.length, `${seed}:them`, HEARD.them),
    };
  });
  const { tribe, digs, ours, theirFinds } = day;

  const [dug, setDug] = useState<number[]>([]);
  /** The square you sent somebody to, by which of the digs it came from. */
  const [sent, setSent] = useState<Record<number, number>>({});
  /** How many of morning, lunch and night have come round. */
  const [times, setTimes] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const [refused, setRefused] = useState<string | null>(null);

  const bags = ours.bags.length;
  const at = dug.length;
  const found = bagsFound(ours, dug);
  const theirs = at === 0 ? 0 : theirFinds[at - 1];
  const over = found === bags || theirs === bags || at === digs;
  const digger = (dig: number) => tribe[dig % tribe.length];

  const clues = dug.map((hole, i) => clueFrom(ours, hole, dug.slice(0, i + 1)));
  /** What each digger went on to say. Nothing yet, if it was you and you haven't. */
  const tips: Tip[] = clues.map((clue, i) => ({
    squares: digger(i).how === "you" ? (i in sent ? [sent[i]] : []) : (clue?.squares ?? []),
    after: i + 1,
  }));
  const openTips = tips.map((tip) => stillOpen(ours, tip, dug));

  const telling = !over && at > 0 && digger(at - 1).how === "you" && !(at - 1 in sent);
  const waiting = !over && !telling && at === times * tribe.length;
  const now = over || telling || waiting ? null : digger(at);

  /** What this player's own digs told them, which is the one thing they can't dig. */
  const own = now
    ? clues.flatMap((clue, i) => (clue && digger(i) === now ? stillOpen(ours, { squares: clue.squares, after: i + 1 }, dug) : []))
    : [];
  const usable = openTips.map((open, i) => (now && digger(i) === now ? [] : open.filter((s) => !own.includes(s))));
  const newest = usable.findLast((open) => open.length > 0) ?? [];
  /** A mate with a choice asks you. With only one square named, they just go and dig it. */
  const asking = now?.how === "asks" && newest.length > 1;
  const yourMove = telling || now?.how === "you" || asking;
  const lit = telling ? (clues[at - 1]?.squares ?? []) : newest;
  /** One square it could be, so there is nothing to choose and it's picked already. */
  const choice = picked ?? (telling && lit.length === 1 ? lit[0] : null);

  function dig(square: number) {
    setDug((d) => [...d, square]);
    setPicked(null);
    setRefused(null);
  }

  // Somebody in the tribe who has been told where, or who doesn't need to be.
  useEffect(() => {
    if (!now || yourMove) return;
    const timer = setTimeout(() => {
      const justTold = digger(at - 1).how === "you" ? usable[at - 1] : [];
      dig(justTold[0] ?? pretendDig(ours, dug, usable, `${seed}:us`, HEARD.us));
    }, THINK_MS);
    return () => clearTimeout(timer);
    // One timer for each dig: everything else it reads comes from the digs made so far.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, yourMove, now?.name]);

  function tap(square: number) {
    if (!yourMove || dug.includes(square)) return;
    if (own.includes(square)) {
      setPicked(null);
      setRefused(now?.how === "you" ? "That's your own clue. Somebody else has to dig that one." : `That's ${now?.name}'s own clue. Somebody else has to dig that one.`);
      return;
    }
    setRefused(null);
    setPicked(square === picked ? null : square);
  }

  function go() {
    if (choice === null) return;
    if (telling) {
      setSent({ ...sent, [at - 1]: choice });
      setPicked(null);
      setRefused(null);
    } else dig(choice);
  }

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

  /** What each digger put in the chat, with anything past three squares said as a direction. */
  const chat = dug.flatMap((square, i) => {
    const { name, how } = digger(i);
    const clue = clues[i];
    if (how === "you" && !(i in sent)) return [];
    const got = ours.bags.includes(square) ? `Got one at ${squareName(ours, square)}! 💰` : `Nothing at ${squareName(ours, square)}.`;
    const next =
      how === "you"
        ? `Somebody dig ${squareName(ours, sent[i])}!`
        : clue && clue.squares.length <= 3
          ? `Somebody dig ${listed(clue.squares.map((s) => squareName(ours, s)))}.`
          : clue
            ? `Next one's ${pointing(clue)} of there.`
            : "";
    return [{ who: name, text: `${got} ${next}` }];
  });
  if (asking) chat.push({ who: now.name, text: "Which one should I dig?" });

  const clue = telling ? clues[at - 1] : null;
  const latest = chat[chat.length - 1];
  const button = telling
    ? choice === null ? "Tap a lit square to tell your tribe" : `Tell your tribe: dig ${squareName(ours, choice)}`
    : asking
      ? choice === null ? `Tap a square for ${now.name}` : `Tell ${now.name}: dig ${squareName(ours, choice)}`
      : choice === null ? "Your dig. Tap a square" : `Dig ${squareName(ours, choice)}`;

  return (
    <div>
      <div className="mb-2 grid grid-cols-2 gap-2 text-center">
        {[
          { who: "Your tribe", n: found },
          { who: "Other tribe", n: theirs },
        ].map(({ who, n }) => (
          <p key={who} className="rounded-xl border border-edge bg-night-2 py-2 text-sm text-mute">
            {who} <span key={n} className="count-pop inline-block font-bold text-gold">💰 {n}</span> of {bags}
          </p>
        ))}
      </div>
      <div role="status" className="flex min-h-18 flex-col items-center justify-center text-center">
        {refused ? (
          <p className="font-semibold text-fire">{refused}</p>
        ) : clue ? (
          <>
            <p className="font-semibold text-sand">
              {ours.bags.includes(dug[at - 1]) ? "You got one! 💰 The next is " : "Nothing there. The nearest bag is "}
              <strong className="text-gold">{pointing(clue)}</strong>.
            </p>
            <p className="text-sm text-mute">Only you know, and you can&apos;t dig it. Tell somebody.</p>
          </>
        ) : latest ? (
          <p className="text-txt">
            <span className="font-semibold text-gold">{latest.who}:</span> {latest.text}
          </p>
        ) : (
          <p className="font-semibold text-sand">{bags} bags are buried here. Find them before the other tribe does.</p>
        )}
      </div>
      <div className="mt-2">
        <TreasureGrid
          map={ours}
          dug={dug}
          lit={lit}
          picked={choice ?? undefined}
          clue={clue ? { hole: dug[at - 1], away: clue.away, way: clue.way } : undefined}
          onTap={tap}
        />
      </div>
      {/* Stays in reach of a thumb: the map is most of a phone screen by itself. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-2 bg-night px-4 py-2">
        {waiting ? (
          <button type="button" onClick={() => setTimes(times + 1)} className="w-full rounded-full bg-fire py-4 font-semibold text-night">
            {times === 1 ? "Skip to lunch for more digs" : "Skip to tonight for the last digs"}
          </button>
        ) : now && !yourMove ? (
          <p className="py-4 text-center text-mute">{now.name} is digging…</p>
        ) : (
          <button
            type="button"
            disabled={choice === null}
            onClick={go}
            className="w-full rounded-full border border-gold py-4 font-semibold text-gold enabled:border-fire enabled:bg-fire enabled:text-night"
          >
            {button}
          </button>
        )}
      </div>
      <div className="mt-2 rounded-2xl border border-edge bg-night-2 p-3 text-sm">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Tribe chat · {TIMES[times - 1]}</p>
        <div className="mt-1 flex min-h-16 flex-col justify-end gap-1">
          {chat.slice(-4).map((m, i) => (
            <p key={`${chat.length}-${i}`} className="text-txt">
              <span className="font-semibold text-sand">{m.who}:</span> {m.text}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
