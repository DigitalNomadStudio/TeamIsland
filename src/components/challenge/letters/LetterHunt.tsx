"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  FIRST_IN_MARKS,
  letterMark,
  letterWinner,
  lettersOf,
  phraseCracked,
  phrasesFor,
  seededOrder,
  shownSpots,
  type LetterFound,
} from "@/modules/challenge-engine";
import type { PhotoStamp } from "../surfaces/camera";
import { LetterCamera } from "./LetterCamera";
import { PhraseTiles, type Tile } from "./PhraseTiles";
import { SIGN_STYLES, signPicture, signWith, type Sign } from "./signs";

/** You and six others, so a phrase of seven. */
const MATES = 6;
/** How often something happens while you're out looking. */
const BEAT_MS = 4_000;
/** The beats the other tribe's photos turn up on. */
const PHOTO_BEATS = [2, 4];

type Verdict = "fine" | "real" | "caught";

/**
 * Letter Hunt with a pretend tribe and pretend rivals, a whole day in a few minutes. You crack
 * the phrase, choose a letter and photograph it. One of your tribe never finds theirs, so you
 * decide between finding it for them and handing in with a gap.
 */
export function LetterHunt({ seed, names, stamp, recap }: { seed: string; names: string[]; stamp: PhotoStamp; recap: string }) {
  const [day] = useState(() => {
    const mates = names.slice(0, MATES);
    const [ours, theirs] = phrasesFor(seed, [MATES + 1, MATES + 1]);
    const theirSpots = seededOrder(lettersOf(theirs.text).map((_, i) => i), `${seed}:theirs`);
    const [badOne] = seededOrder([0, 1], `${seed}:cheat`);
    return {
      mates,
      ours,
      theirs,
      /** Two of the other tribe's photos to look over, and one of them is a cheat. */
      photos: PHOTO_BEATS.map((beat, i) => {
        const letter = lettersOf(theirs.text)[theirSpots[i]];
        return { beat, letter, spot: theirSpots[i], sign: signWith(letter, i + 1), bad: i === badOne };
      }),
      theirHelped: theirSpots[2],
      quickIfHelping: seededOrder([true, false], `${seed}:quick`)[0],
    };
  });
  const { mates, ours, theirs, photos } = day;
  const letters = lettersOf(ours.text);

  const [cracked, setCracked] = useState(false);
  const [guess, setGuess] = useState("");
  /** The last wrong guess, while the tribe is shut out because of it. */
  const [locked, setLocked] = useState<string | null>(null);
  const [free, setFree] = useState(0);

  const [picked, setPicked] = useState<number | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const [beat, setBeat] = useState(0);
  /** The spot you're out photographing right now. */
  const [out, setOut] = useState<number | null>(null);
  const [found, setFound] = useState<Record<number, string>>({});
  const [verdicts, setVerdicts] = useState<Verdict[]>([]);
  const [handedIn, setHandedIn] = useState(false);

  const hunting = mine !== null && !handedIn;
  useEffect(() => {
    if (!hunting) return;
    const timer = setInterval(() => setBeat((b) => b + 1), BEAT_MS);
    return () => clearInterval(timer);
  }, [hunting]);

  function tryIt(e: FormEvent) {
    e.preventDefault();
    if (locked || guess.trim() === "") return;
    if (phraseCracked(ours, guess)) setCracked(true);
    else setLocked(guess.trim());
    setGuess("");
  }

  if (!cracked) {
    const shown = shownSpots(ours, free, seed);
    const tiles = letters.map((letter, i): Tile => (shown.includes(i) ? { kind: "wanted", letter } : { kind: "blank" }));
    return (
      <div>
        <div className="rounded-2xl border border-gold/50 bg-gold/10 p-4 text-center">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Your clue</p>
          <p className="mt-1 text-xl text-sand">{ours.clue}</p>
        </div>
        <div className="my-6">
          <PhraseTiles text={ours.text} tiles={tiles} />
        </div>
        <Chat
          lines={[
            { who: mates[0], text: "Don't just type anything. A wrong one shuts us all out!" },
            { who: mates[1], text: free > 0 ? "That letter helps. Anyone?" : "No idea. You have a go." },
          ]}
        />
        {locked ? (
          <div role="status" className="mt-4 rounded-2xl border border-fire/50 bg-fire/10 p-4 text-center">
            <p className="text-lg font-semibold text-sand">It isn&apos;t &ldquo;{locked}&rdquo;</p>
            <p className="mt-1 text-sm text-txt">Nobody in your tribe can guess for five minutes.</p>
            <button type="button" onClick={() => setLocked(null)} className="mt-3 w-full rounded-full border border-gold py-3 text-gold">
              Skip the five minutes
            </button>
          </div>
        ) : (
          <form onSubmit={tryIt} className="mt-4 flex gap-2">
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="characters"
              enterKeyHint="send"
              aria-label="What's the phrase?"
              placeholder="What's the phrase?"
              className="min-w-0 flex-1 rounded-full border border-gold bg-night px-4 py-3 text-base text-txt placeholder:text-mute"
            />
            <button type="submit" disabled={guess.trim() === ""} className="rounded-full border border-edge px-5 font-semibold text-mute enabled:border-fire enabled:bg-fire enabled:text-night">
              Guess
            </button>
          </form>
        )}
        {free < letters.length - 1 ? (
          <button type="button" onClick={() => setFree(free + 1)} className="mt-3 w-full rounded-full border border-edge py-3 text-sm text-txt">
            {free === 0 ? "Stuck? Skip two hours for a free letter" : "Skip another hour for one more letter"}
          </button>
        ) : null}
      </div>
    );
  }

  if (mine === null) {
    return (
      <div className="text-center">
        <p className="font-display text-3xl text-gold">You cracked it!</p>
        <p role="status" className="mt-2 mb-5 text-lg text-sand">Which letter will you find? Tap it.</p>
        <PhraseTiles text={ours.text} tiles={letters.map((letter) => ({ kind: "wanted", letter }))} onTap={setPicked} picked={picked ?? undefined} />
        <div className="mt-6 text-left">
          <Chat lines={[{ who: mates[0], text: "You pick first. We'll sort out the rest." }]} />
        </div>
        <button
          type="button"
          disabled={picked === null}
          onClick={() => setMine(picked)}
          className="mt-4 w-full rounded-full border border-edge py-4 font-semibold text-mute enabled:border-fire enabled:bg-fire enabled:text-night"
        >
          {picked === null ? "Tap a letter" : `I'll find the ${letters[picked]}`}
        </button>
      </div>
    );
  }

  /** Everybody else takes a letter each, in the order they'll find them. The last one never does. */
  const theirJobs = seededOrder(
    letters.map((_, i) => i).filter((i) => i !== mine),
    `${seed}:jobs`,
  ).map((spot, i) => ({ spot, who: mates[i] }));
  const stuck = theirJobs[theirJobs.length - 1];
  const inSoFar = theirJobs.slice(0, Math.min(beat, theirJobs.length - 1));
  const givenUp = beat >= theirJobs.length;

  const tiles = letters.map((letter, i): Tile => {
    if (found[i]) return { kind: "photo", letter, src: found[i] };
    if (inSoFar.some((j) => j.spot === i)) return { kind: "sign", letter, style: signWith(letter, i).style };
    return { kind: "wanted", letter, who: i === mine ? "You" : theirJobs.find((j) => j.spot === i)?.who };
  });

  if (handedIn) {
    const helped = found[stuck.spot] !== undefined;
    const first = !helped || day.quickIfHelping;
    const how = letters.map((_, i): LetterFound => (i !== stuck.spot ? "own" : helped ? "helped" : "missing"));
    const caught = photos.find((_, i) => verdicts[i] === "caught");
    const theirHow = lettersOf(theirs.text).map((_, i): LetterFound => (i === caught?.spot ? "missing" : i === day.theirHelped ? "helped" : "own"));
    const us = letterMark(how, first);
    const them = letterMark(theirHow, !first);
    const winner = letterWinner({ mark: us, first }, { mark: them });
    const theirTiles = lettersOf(theirs.text).map((letter, i): Tile =>
      i === caught?.spot ? { kind: "blank" } : { kind: "sign", letter, style: SIGN_STYLES[i % SIGN_STYLES.length] },
    );
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-5 text-center ${winner === "them" ? "border-fire/50 bg-fire/10" : "border-gold/50 bg-gold/10"}`}>
          <p className="font-display text-3xl text-sand">{winner === "us" ? "Your tribe wins!" : "They got you"}</p>
          <p className="mt-2 text-txt">{us === them ? `Both on ${us}, and ${first ? "you" : "they"} handed in first.` : `You got ${us} out of 100. They got ${them}.`}</p>
          <p className="mt-1 text-sm text-mute">In a season, the tribe that loses goes to council.</p>
        </div>
        <Side
          title="Your tribe"
          mark={us}
          text={ours.text}
          tiles={tiles.map((t): Tile => (t.kind === "wanted" ? { kind: "blank" } : t))}
          notes={[helped ? `You found ${stuck.who}'s letter for them.` : "You handed in with a letter missing.", first ? `First in, ${FIRST_IN_MARKS} extra marks.` : ""]}
        />
        <Side
          title="The other tribe"
          mark={them}
          text={theirs.text}
          tiles={theirTiles}
          notes={["Somebody needed help with one of theirs.", caught ? "You caught a cheat, so one came out." : "One of their photos was a cheat, and nobody caught it.", first ? "" : `First in, ${FIRST_IN_MARKS} extra marks.`]}
        />
        <div className="rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The host&apos;s recap</p>
          <p className="mt-2 text-lg text-txt">{recap}</p>
        </div>
      </div>
    );
  }

  if (out !== null) {
    return (
      <LetterCamera
        key={out}
        letter={letters[out]}
        stamp={stamp}
        onBack={() => setOut(null)}
        onDone={({ tile }) => {
          setFound({ ...found, [out]: tile });
          setOut(null);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  const gotMine = found[mine] !== undefined;
  const gotTheirs = found[stuck.spot] !== undefined;
  const checking = photos[verdicts.length];
  const toCheck = checking && beat >= checking.beat ? checking : null;

  const chat = [
    ...inSoFar.map((j) => ({ who: j.who, text: `Got the ${letters[j.spot]}! ${signWith(letters[j.spot], j.spot).street}.` })),
    ...(givenUp ? [{ who: stuck.who, text: `I can't find ${letters[stuck.spot]} anywhere. Sorry!` }] : []),
    ...(gotTheirs ? [{ who: stuck.who, text: "You legend. I owe you one." }] : []),
  ];
  const status = !gotMine
    ? `Go and find your ${letters[mine]}.`
    : !givenUp
      ? "Yours is in. The others are still looking."
      : gotTheirs
        ? "Every letter's in. Hand it in!"
        : `${stuck.who} can't find the ${letters[stuck.spot]}. What now?`;

  return (
    <div>
      <p role="status" className="mb-4 text-center text-lg font-semibold text-sand">{status}</p>
      <PhraseTiles text={ours.text} tiles={tiles} />
      <div className="mt-5">
        <Chat lines={chat.length > 0 ? chat : [{ who: mates[0], text: "Right, off we go!" }]} />
      </div>

      {!gotMine ? (
        <button type="button" onClick={() => setOut(mine)} className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night">
          I&apos;m at a street sign
        </button>
      ) : givenUp ? (
        <div className="mt-4 space-y-3">
          {gotTheirs ? null : (
            <button type="button" onClick={() => setOut(stuck.spot)} className="w-full rounded-full bg-fire py-3 font-semibold text-night">
              Find it for {stuck.who}
              <span className="block text-xs font-normal">Costs a little, and the other tribe might hand in first</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setHandedIn(true);
              window.scrollTo(0, 0);
            }}
            className={`w-full rounded-full py-3 font-semibold ${gotTheirs ? "bg-fire text-night" : "border border-gold text-gold"}`}
          >
            Hand it in
            {gotTheirs ? null : <span className="block text-xs font-normal">Costs more, but you&apos;ll be first</span>}
          </button>
        </div>
      ) : null}

      {toCheck ? (
        <CheckPhoto
          key={verdicts.length}
          sign={toCheck.sign}
          letter={toCheck.letter}
          bad={toCheck.bad}
          onDone={(v) => setVerdicts([...verdicts, v])}
        />
      ) : null}
    </div>
  );
}

/** One of the other tribe's photos, to let through or to challenge. */
function CheckPhoto({ sign, letter, bad, onDone }: { sign: Sign; letter: string; bad: boolean; onDone: (v: Verdict) => void }) {
  const [asked, setAsked] = useState(false);
  return (
    <section className="mt-6 rounded-2xl border border-edge bg-night-2 p-4">
      <h2 className="text-lg text-sand">The other tribe found {/^[AEFHILMNORS]$/.test(letter) ? "an" : "a"} {letter}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={signPicture(sign, bad)} alt={bad ? `A photo of a laptop showing a sign for ${sign.street}` : `A photo of a street sign, ${sign.street}`} className="mx-auto mt-3 max-h-72 rounded-xl" />
      {asked ? (
        <>
          <p role="status" className="mt-3 text-txt">
            <span className="font-semibold text-gold">The host:</span>{" "}
            {bad
              ? `Caught. The phone was 14 km from ${sign.street}, and that's a photo of a screen. The letter comes out.`
              : `It's real. The phone was 8 metres from ${sign.street}. The letter stays.`}
          </p>
          <button type="button" onClick={() => onDone(bad ? "caught" : "real")} className="mt-3 w-full rounded-full border border-gold py-3 text-gold">
            Got it
          </button>
        </>
      ) : (
        <>
          <p className="mt-3 text-center text-txt">Is it a real street sign? If it looks wrong, challenge it and the host will check. A cheat&apos;s letter comes out.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => onDone("fine")} className="flex-1 rounded-full border border-edge py-3 text-txt">
              Looks fine
            </button>
            <button type="button" onClick={() => setAsked(true)} className="flex-1 rounded-full border border-fire py-3 font-semibold text-fire">
              Challenge it
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function Side({ title, mark, text, tiles, notes }: { title: string; mark: number; text: string; tiles: Tile[]; notes: string[] }) {
  return (
    <section className="rounded-2xl border border-edge bg-night-2 p-4">
      <h2 className="mb-3 flex justify-between text-xl text-sand">
        {title} <span className="font-bold text-gold">{mark}</span>
      </h2>
      <PhraseTiles text={text} tiles={tiles} />
      <p className="mt-3 text-center text-sm text-mute">{notes.filter(Boolean).join(" ")}</p>
    </section>
  );
}

/** The tribe's chat, newest at the bottom and always in view. */
function Chat({ lines }: { lines: { who: string; text: string }[] }) {
  return (
    <div className="rounded-2xl border border-edge bg-night-2 px-3 py-2 text-sm">
      <p className="text-[0.65rem] tracking-[0.16em] text-gold uppercase">Tribe chat</p>
      <div aria-live="polite" className="flex max-h-24 flex-col-reverse gap-0.5 overflow-y-auto leading-5">
        {lines
          .map((m, i) => (
            <p key={i} className="text-txt">
              <span className="font-semibold text-sand">{m.who}:</span> {m.text}
            </p>
          ))
          .reverse()}
      </div>
    </div>
  );
}
