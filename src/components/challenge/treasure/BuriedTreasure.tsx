"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  DIGS_EACH,
  bagsFound,
  directions,
  follow,
  nearestBag,
  pretendDig,
  pretendTribe,
  treasureMap,
  treasureWinner,
} from "@/modules/challenge-engine";
import { Compass } from "./Compass";
import { TreasureGrid } from "./TreasureGrid";

const TIMES = ["Morning", "Lunch", "Night"];
/** Long enough to follow the directions yourself before somebody else has a go at them. */
const THINK_MS = 4_000;
/** How often the pretend players end up where they were sent. */
const RIGHT = { us: 0.7, them: 0.8 };
/** What somebody says when they went the wrong way. Short, so the directions after it stay in view. */
const OOPS = ["Oops. Left or right?", "Oops. Map's upside down.", "Oops. Which way's east?"];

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

/**
 * Buried Treasure with a pretend tribe and pretend rivals, a whole day in a few minutes.
 * After you dig, only you can see the nearest bag, so you type the way to it and a mate digs. They
 * do the same for you.
 */
export function BuriedTreasure({ seed, names, recap }: { seed: string; names: string[]; recap: string }) {
  const [day] = useState(() => {
    const tribe = order(names);
    const digs = tribe.length * DIGS_EACH;
    return {
      tribe,
      digs,
      ours: treasureMap(`${seed}:us`, digs),
      theirFinds: pretendTribe(treasureMap(`${seed}:them`, digs), digs, `${seed}:them`, RIGHT.them),
    };
  });
  const { tribe, digs, ours, theirFinds } = day;

  const [dug, setDug] = useState<number[]>([]);
  /** The square you sent somebody to, by which of the digs it came from. */
  const [sent, setSent] = useState<Record<number, number>>({});
  /** What you typed, and anything a mate said back, by the same. */
  const [said, setSaid] = useState<{ dig: number; who: string; text: string }[]>([]);
  const [typing, setTyping] = useState("");
  /** How many of morning, lunch and night have come round. */
  const [times, setTimes] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);

  const bags = ours.bags.length;
  const at = dug.length;
  const found = bagsFound(ours, dug);
  const theirs = at === 0 ? 0 : theirFinds[at - 1];
  const over = found === bags || theirs === bags || at === digs;
  const digger = (dig: number) => tribe[dig % tribe.length];

  /** The last hole, lit up on everybody's map. All the directions start from it. */
  const base = at > 0 ? dug[at - 1] : null;
  const bag = base === null ? null : nearestBag(ours, base, dug);
  const telling = !over && base !== null && digger(at - 1).how === "you" && !(at - 1 in sent);
  /** Where the last digger has sent everybody. The truth, unless that was you and you typed something else. */
  const target = sent[at - 1] ?? bag;
  const waiting = !over && !telling && at === times * tribe.length;
  const now = over || telling || waiting ? null : digger(at);
  const alone = now?.how === "alone";

  function dig(square: number) {
    setDug((d) => [...d, square]);
    setPicked(null);
  }

  /** Whoever digs next reads what you typed, and goes there if it makes any sense. */
  function tell(e: FormEvent) {
    e.preventDefault();
    const text = typing.trim();
    if (!text || base === null) return;
    const to = follow(ours, base, text);
    const next = digger(at).name;
    const reply =
      to === "lost" ? "Which way, and how many steps?" : to === "sea" ? "That's in the sea!" : dug.includes(to) ? "Somebody's dug that one already." : null;
    setSaid([...said, { dig: at - 1, who: "You", text }, ...(reply ? [{ dig: at - 1, who: next, text: reply }] : [])]);
    setTyping("");
    if (reply === null) setSent({ ...sent, [at - 1]: to as number });
  }

  // The map and the chat fill a phone between them, so start with the pair of them in view.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, []);

  // Somebody in the tribe having a go at the directions by themselves.
  useEffect(() => {
    if (!alone || target === null) return;
    const timer = setTimeout(() => dig(pretendDig(ours, dug, target, `${seed}:us`, RIGHT.us)), THINK_MS);
    return () => clearTimeout(timer);
  }, [alone, target, ours, dug, seed]);

  function tap(square: number) {
    if (now && !alone && !dug.includes(square)) setPicked(square === picked ? null : square);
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

  /** The tribe's chat: how each dig went and the way to the next one, and whatever you typed. */
  const chat = dug.flatMap((square, i) => {
    const { name, how } = digger(i);
    if (how === "you") return said.filter((m) => m.dig === i);
    const before = dug.slice(0, i);
    const next = nearestBag(ours, square, dug.slice(0, i + 1));
    const lost = how === "alone" && (sent[i - 1] ?? nearestBag(ours, before[i - 1], before)) !== square;
    const went = ours.bags.includes(square) ? "Got one! 💰" : lost ? OOPS[i % OOPS.length] : "Nothing here.";
    return [{ who: name, text: next === null ? went : `${went} Next one's ${directions(ours, square, next)}.` }];
  });
  if (now?.how === "asks") chat.push({ who: now.name, text: "Help! Which square is that?" });

  const status = telling
    ? `${ours.bags.includes(base as number) ? "You got one! 💰" : "Nothing there."} But you can see the nearest bag, and nobody else can. Tell them the way from the gold square.`
    : waiting
      ? "Everybody's had their dig for now."
      : alone
        ? `${now?.name} is counting the squares…`
        : base === null
          ? `${bags} bags are buried here. Find them before the other tribe does.`
          : now?.how === "asks"
            ? `${now.name} needs help. Work it out from the chat, and tap the square.`
            : "Your dig. Follow the last message, counting from the gold square.";

  return (
    <div ref={top}>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <p className="text-sm text-mute">
            Us <span key={`us${found}`} className="count-pop inline-block font-bold text-gold">💰 {found}</span>
            <span className="mx-2">Them</span>
            <span key={`them${theirs}`} className="count-pop inline-block font-bold text-gold">💰 {theirs}</span>
            <span className="ml-2">of {bags}</span>
          </p>
          <p role="status" className="mt-1 text-sm font-semibold text-sand">{status}</p>
        </div>
        <Compass className="w-22 shrink-0" />
      </div>
      <div className="mt-1">
        <TreasureGrid map={ours} dug={dug} base={base ?? undefined} picked={picked ?? undefined} secret={telling ? (bag ?? undefined) : undefined} onTap={tap} />
      </div>
      {/* The chat stays on the screen with the map, so nobody has to leave one to look at the other. */}
      <div className="sticky bottom-0 z-10 -mx-4 bg-night px-4 pt-1.5 pb-2">
        <div className="rounded-2xl border border-edge bg-night-2 px-3 py-1.5 text-sm">
          <p className="text-[0.65rem] tracking-[0.16em] text-gold uppercase">Tribe chat · {TIMES[times - 1]}</p>
          {/* One line while you type, to leave the map in view above a phone's keyboard. */}
          <div aria-live="polite" className={`flex flex-col-reverse gap-0.5 overflow-y-auto leading-5 ${telling ? "h-5" : "h-16"}`}>
            {chat
              .map((m, i) => (
                <p key={i} className="text-txt">
                  <span className="font-semibold text-sand">{m.who}:</span> {m.text}
                </p>
              ))
              .reverse()}
          </div>
        </div>
        {telling ? (
          <form onSubmit={tell} className="mt-1.5">
            <div className="flex gap-2">
              <input
                value={typing}
                onChange={(e) => setTyping(e.target.value)}
                maxLength={120}
                autoComplete="off"
                enterKeyHint="send"
                aria-label="Tell your tribe where it is"
                placeholder="Like: 2 north, 1 east"
                className="min-w-0 flex-1 rounded-full border border-gold bg-night px-4 py-2.5 text-base text-txt placeholder:text-mute"
              />
              <button type="submit" disabled={typing.trim() === ""} className="rounded-full border border-edge px-5 font-semibold text-mute enabled:border-fire enabled:bg-fire enabled:text-night">
                Send
              </button>
            </div>
          </form>
        ) : waiting ? (
          <button type="button" onClick={() => setTimes(times + 1)} className="mt-1.5 w-full rounded-full bg-fire py-3 font-semibold text-night">
            {times === 1 ? "Skip to lunch for more digs" : "Skip to tonight for the last digs"}
          </button>
        ) : (
          <button
            type="button"
            disabled={picked === null}
            onClick={() => picked !== null && dig(picked)}
            className="mt-1.5 w-full rounded-full border border-gold py-3 font-semibold text-gold enabled:border-fire enabled:bg-fire enabled:text-night"
          >
            {alone
              ? `Waiting for ${now?.name}`
              : now?.how === "asks"
                ? picked === null ? `Tap the square for ${now.name}` : `Send ${now.name} there`
                : picked === null ? "Tap a square" : "Dig here"}
          </button>
        )}
      </div>
    </div>
  );
}
