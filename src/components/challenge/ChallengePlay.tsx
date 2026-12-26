"use client";

import { useState, type ReactNode } from "react";
import { todayISO } from "@/modules/game-core";
import {
  PAIRS_MISS_MS,
  boardSeed,
  checksSummary,
  crowdMark,
  fireBoard,
  ropeBoard,
  bridgeBoard,
  crabBeach,
  eelPool,
  goesFor,
  groupOrder,
  hiddenNumber,
  holdRivals,
  huntColour,
  huntExample,
  kmWords,
  letterGrid,
  levelOf,
  lightSequence,
  lightWaits,
  loreRun,
  markRun,
  oddRounds,
  oddSlips,
  openInstance,
  pairsBoard,
  patternPuzzles,
  placesOut,
  pretendPicks,
  pretendScores,
  uniqueQuestions,
  uniqueScores,
  uniqueSeconds,
  rankEntries,
  roomList,
  roomQuestion,
  seededOrder,
  runAutoChecks,
  scoreEntry,
  settleChallenge,
  shortestWord,
  stampEntry,
  strikeEntry,
  submitEntry,
  type AutoCheck,
  type Challenge,
  type ChallengeInstance,
  type Entry,
  type Level,
} from "@/modules/challenge-engine";
import type { GroupView } from "@/app/season/[id]/challenges/actions";
import { wonNews, type PlayingFor } from "@/modules/host";
import { Goes } from "./Goes";
import { WinnerFuss } from "./WinnerFuss";
import { ChallengeShell } from "./ChallengeShell";
import { DemoWall, type WallResult } from "./DemoWall";
import { DEMO_ABOUT, DEMO_ANSWERS } from "./demoGroup";
import { ShowMe, hasHint } from "./show/ShowMe";
import { BeatTheLight } from "./surfaces/BeatTheLight";
import { BestCaption } from "./surfaces/BestCaption";
import { CarryTheFire } from "./surfaces/CarryTheFire";
import { BuriedTreasure } from "./treasure/BuriedTreasure";
import { ShellDig } from "./shells/ShellDig";
import { LetterHunt } from "./letters/LetterHunt";
import { BuildTheBridges } from "./surfaces/BuildTheBridges";
import { FreeTheEels } from "./surfaces/FreeTheEels";
import { HiddenCrabs } from "./surfaces/HiddenCrabs";
import { UntangleTheRopes } from "./surfaces/UntangleTheRopes";
import { FarDemo } from "./far/FarDemo";
import { AmIUnique } from "./surfaces/AmIUnique";
import { CrackThePattern } from "./surfaces/CrackThePattern";
import { CrowdNumber } from "./surfaces/CrowdNumber";
import { LiveCaption } from "./surfaces/LiveCaption";
import { LiveWhoSaid } from "./surfaces/LiveWhoSaid";
import { LongWord } from "./surfaces/LongWord";
import { ReadTheRoom } from "./surfaces/ReadTheRoom";
import { OddOneOut } from "./surfaces/OddOneOut";
import { FarLink, type FarPlay } from "./far/FarLink";
import { ChaseTheCrab } from "./surfaces/ChaseTheCrab";
import { BreakTheCode } from "./surfaces/BreakTheCode";
import { Pairs } from "./surfaces/Pairs";
import { CameraPractice } from "./surfaces/CameraPractice";
import { PhotoBrief } from "./surfaces/PhotoBrief";
import type { WhoAgainst } from "./KindBadge";
import { OneNumber } from "./surfaces/OneNumber";
import { PickTarget } from "./surfaces/PickTarget";
import { SteadyHands } from "./surfaces/SteadyHands";
import { StopOnMark } from "./surfaces/StopOnMark";
import { TapBack } from "./surfaces/TapBack";
import { TrueOrNot } from "./surfaces/TrueOrNot";
import { WhoSaidWhat } from "./surfaces/WhoSaidWhat";

export interface SurfaceResult {
  score: number;
  secondary?: number;
  /** Something came in but the task was not finished. */
  partial?: boolean;
  /** They have goes left and don't want them. */
  stop?: boolean;
  /** What the pretend players scored, when the challenge itself worked it out. Demo only. */
  rivals?: Record<string, number>;
  /** The stamped picture, small, for a challenge that needs the camera. */
  photo?: string;
  /** The Long Word: the word itself. */
  word?: string;
  /** A challenge scored on everybody's answers sends what you put, and the score comes at the deadline. */
  answer?: Record<string, unknown>;
}

/** The date and time on the photo, by the player's own clock and not the world's. */
function stampAt(iso: string, playerName: string) {
  const at = new Date(iso);
  return { date: todayISO(at), time: at.toTimeString().slice(0, 5), playerName };
}

/**
 * A real season's challenge rather than the demo. The instance comes from the
 * server and so does the stamp: the screen hands the surface's number over and
 * the server says whether it was accepted.
 */
export interface LivePlay {
  instance: ChallengeInstance;
  /** "Week 3 · Immunity". */
  step: string;
  playerName: string;
  /** For a challenge that deals everybody their own board. */
  playerId: string;
  /** Resolves to a refusal in plain words, or null once the entry is in. */
  onSubmit: (result: SurfaceResult & { twistMet: boolean }) => Promise<string | null>;
  /** Faraway Friends only, where somebody else's phone sends the entry in. */
  far?: FarPlay;
  /** A challenge scored on everybody's answers: what the server says this player can see and do. */
  group?: GroupView;
  /** What winning this one gets you. */
  playingFor?: PlayingFor;
  /** Buried Treasure: the tribe's map, which keeps itself up to date and takes the digs. */
  map?: ReactNode;
  /** They have started already, so there is no opening screen to go through again. */
  begun?: boolean;
  who?: WhoAgainst;
}

/** Standing in for live reads from the other phones. */
const RIVALS = ["Mia", "Jonno", "Priya", "Tane", "Dek", "Rosa", "Yusuf"];
/**
 * What sits under Start, where a challenge has something worth knowing first. The rest
 * say how many goes you get.
 */
const START_NOTE: Partial<Record<Challenge["format"], string>> = {
  "rare-pick": "25 seconds a question. The clock starts when you tap Start.",
  pattern: "Twenty puzzles, about seven minutes. The clock starts when you tap Start.",
};
/** The harder ones, where each player gets a board of their own and the quickest wins. */
const PUZZLES: Challenge["format"][] = ["fire-paths", "rope-tangle", "island-bridges", "eel-pool", "crab-beach"];
const ME = "you";

const WINDOW = {
  opensAt: "2027-02-05T09:00:00.000Z",
  deadlineAt: "2027-02-08T09:00:00.000Z",
};

/** Council day, for the one that drops a few hours before the vote. */
const COUNCIL_DAY = {
  opensAt: "2027-02-10T06:00:00.000Z",
  deadlineAt: "2027-02-10T07:00:00.000Z",
};

const hoursFrom = (opensAt: string, hours: number) => ({
  opensAt,
  deadlineAt: new Date(Date.parse(opensAt) + hours * 3_600_000).toISOString(),
});

type Stage = "drop" | "camera" | "playing" | "done";

/**
 * Moves a player through one challenge: the drop, the surface, the stamp.
 *
 * There is one opening screen: the twist, the host's line, a hint and Start, with the
 * writing kept behind "How to play". Les's call, 21 December 2026. Anything about
 * safety is never hidden, and neither is the brief when there is no hint to watch.
 *
 * Every rule on the way is the module's. This component picks which surface to
 * render for the challenge's `format` and then hands the number it gets back to
 * `submitEntry`, `scoreEntry` and `settleChallenge` — it does not decide what a
 * score means, which way the mode ranks, or who is safe.
 */
export function ChallengePlay({
  challenge,
  live,
  go = 0,
  level,
  howTo,
  onBegin,
}: {
  challenge: Challenge;
  live?: LivePlay;
  /** What "How to play" opens up to. The challenge's own brief when it is left off. */
  howTo?: ReactNode;
  /** Told when Start is pressed. */
  onBegin?: () => void;
  /** Which try this is when somebody plays the demo over, so each one is dealt fresh. */
  go?: number;
  /** How hard to make the demo. A live one was fixed when it opened. */
  level?: Level;
}) {
  // Part two of a challenge is the same challenge, already explained, so it goes straight in.
  const [stage, setStage] = useState<Stage>(live?.far?.mine.token || live?.group?.todo === "two" || live?.begun ? "playing" : "drop");
  const [mine, setMine] = useState<Entry | null>(null);
  /** When Start was pressed, for the stamp preview in a live season. Read in the handler, never in render. */
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  /** The demo's photo, and what the wall made of everybody's. */
  const [photo, setPhoto] = useState<string | null>(null);
  const [wall, setWall] = useState<WallResult | null>(null);
  const [rivals, setRivals] = useState<Record<string, number>>({});

  const onCouncilDay = challenge.kinds.length === 0 && !challenge.opensSeason;
  const instance = live?.instance ?? openInstance({
    id: `demo-${challenge.id}`,
    seasonId: "demo",
    challenge,
    periodIndex: 3,
    kind: "immunity",
    awardsImmunity: !onCouncilDay,
    ...(onCouncilDay ? COUNCIL_DAY : challenge.openForHours ? hoursFrom(WINDOW.opensAt, challenge.openForHours) : WINDOW),
    scope: "whole-game",
    eligiblePlayerIds: [ME, ...RIVALS],
    seed: `demo-seed-${challenge.id}${go > 0 ? `-${go}` : ""}`,
    level,
  });

  const seed = instance.seed as string;

  // The demo season sits in its own week, so the entry is stamped inside that
  // window rather than at the real now — which would be months before the
  // challenge opened, and `checkEntry` would rightly refuse it.
  const takenAt = live
    ? (startedAt ?? instance.opensAt)
    : new Date((Date.parse(instance.opensAt) + Date.parse(instance.deadlineAt)) / 2).toISOString();
  const step = live?.step ?? (challenge.opensSeason ? "Day 1 · The first challenge" : onCouncilDay ? "Week 3 · Council day" : "Week 3 · Immunity");

  function begin() {
    if (live) setStartedAt(new Date().toISOString());
    setStage("playing");
    onBegin?.();
    window.scrollTo(0, 0);
  }

  async function finish(result: SurfaceResult) {
    if (live) {
      if (sending) return;
      setSending(true);
      setRefused(null);
      try {
        // The parent swaps this screen for the results once the server has it.
        setRefused(await live.onSubmit({ ...result, twistMet: true }));
      } catch {
        setRefused("No signal. Your go has not been sent. Try again in a moment.");
      } finally {
        setSending(false);
      }
      return;
    }
    setPhoto(result.photo ?? null);
    setRivals(result.rivals ?? {});
    const { entry } = submitEntry({
      id: `demo-entry-${challenge.id}`,
      instance,
      playerId: ME,
      source: "in-app-camera",
      stamp: stampEntry({
        seasonId: "demo",
        instanceId: instance.id,
        playerId: ME,
        takenAt,
      }),
      submittedAt: takenAt,
      twistMet: true,
      partial: result.partial,
    });
    if (!entry) return;
    const scored = scoreEntry(entry, result.score, result.secondary);
    setMine({
      ...scored,
      autoChecks: runAutoChecks({ entry: scored, instance, challenge }),
    });
    setStage("done");
  }

  if (stage === "camera") {
    return (
      <ChallengeShell name={challenge.name} step={step} who={live?.who}>
        <CameraPractice
          stamp={stampAt(takenAt, live?.playerName ?? "You")}
          onReady={() => {
            setStage("drop");
            window.scrollTo(0, 0);
          }}
        />
      </ChallengeShell>
    );
  }

  if (stage === "drop") {
    // Faraway Friends shows itself on the next screen, going round by itself.
    const nextScreenExplains = challenge.format === "far-photo";
    const startNote =
      START_NOTE[challenge.format] ??
      (onCouncilDay
        ? "One hour from when it drops, whether you're there or not."
        : goesFor(challenge) > 1
          ? "Three goes, and your best one counts."
          : null);
    return (
      <ChallengeShell
        name={challenge.name}
        twist={instance.twist}
        twistName={challenge.twistName}
        deadlineAt={instance.deadlineAt}
        step={step}
        who={live?.who}
      >
        {live?.playingFor ? (
          <section className="mb-4 rounded-2xl border-2 border-gold bg-gold/10 p-5">
            <h2 className="text-2xl leading-tight text-balance text-gold">{live.playingFor.heading}</h2>
            <p className="mt-2 text-txt">{live.playingFor.body}</p>
          </section>
        ) : null}
        <div className="rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">From the host</p>
          <p className="mt-2 text-xl leading-snug text-txt">{challenge.copy.drop}</p>
          {hasHint(challenge.id) || nextScreenExplains ? null : <p className="mt-3 text-mute">{challenge.copy.brief}</p>}
        </div>
        {challenge.safetyNote ? (
          <p className="mt-4 text-sm text-txt">
            <span className="font-semibold text-gold">Before you start.</span> {challenge.safetyNote}
          </p>
        ) : null}
        {nextScreenExplains ? null : <ShowMe id={challenge.id} />}
        {challenge.format === "photo-brief" ? (
          <button
            type="button"
            onClick={() => {
              if (live) setStartedAt(new Date().toISOString());
              setStage("camera");
              window.scrollTo(0, 0);
            }}
            className="mt-3 w-full rounded-full border border-edge py-3 text-txt"
          >
            Test your camera first
          </button>
        ) : null}
        <button type="button" onClick={begin} className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Start
        </button>
        {startNote ? <p className="mt-3 text-center text-sm text-mute">{startNote}</p> : null}
        <details className="group mt-5">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-full border border-edge text-sm text-txt [&::-webkit-details-marker]:hidden">
            How to play
            <span aria-hidden className="transition group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="mt-4">
            {howTo ?? (
              <>
                <p className="text-txt">{challenge.copy.brief}</p>
                <p className="mt-4 text-[0.7rem] tracking-[0.16em] text-gold uppercase">What counts as proof</p>
                <p className="mt-1 text-txt">{challenge.copy.proof}</p>
              </>
            )}
          </div>
        </details>
      </ChallengeShell>
    );
  }

  if (stage === "playing") {
    return (
      <ChallengeShell
        name={challenge.name}
        twist={instance.twist}
        twistName={challenge.twistName}
        deadlineAt={instance.deadlineAt}
        step={step}
        who={live?.who}
      >
        <Goes
          count={goesFor(challenge)}
          mode={challenge.scoring}
          seed={seed}
          describe={(score) => describeGo(challenge, score)}
          onDone={(r) => void finish(r)}
        >
          {(goSeed, onDone) => (
            <Surface
              challenge={challenge}
              seed={PUZZLES.includes(challenge.format) ? boardSeed({ ...instance, seed: goSeed }, live?.playerId ?? ME) : goSeed}
              level={levelOf(instance)}
              twist={instance.twist}
              live={live !== undefined}
              far={live?.far}
              group={live?.group}
              map={live?.map}
              playerId={live?.playerId ?? ME}
              stamp={stampAt(takenAt, live?.playerName ?? "You")}
              onDone={onDone}
            />
          )}
        </Goes>
        {sending ? <p className="mt-4 text-center text-sm text-mute">Sending it in…</p> : null}
        {refused ? <p className="mt-4 rounded-xl border border-fire p-3 text-sm text-fire">{refused}</p> : null}
      </ChallengeShell>
    );
  }

  if (photo && !wall) {
    const twistId = challenge.twists.find((t) => t.text === instance.twist)?.id;
    return (
      <ChallengeShell name={challenge.name} twist={instance.twist} twistName={challenge.twistName} step={step}>
        <DemoWall
          photo={photo}
          colour={huntColour(seed, twistId)}
          twist={instance.twist}
          twistId={twistId}
          names={RIVALS.slice(0, 4)}
          onDone={(result) => {
            if (result.mine === "struck" && mine) setMine(strikeEntry(mine));
            setWall(result);
            window.scrollTo(0, 0);
          }}
        />
      </ChallengeShell>
    );
  }

  return (
    <ChallengeShell
      name={challenge.name}
      twist={instance.twist}
      twistName={challenge.twistName}
      deadlineAt={wall ? undefined : instance.deadlineAt}
      step={step}
    >
      <Submitted
        challenge={challenge}
        instance={instance}
        mine={mine as Entry}
        seed={seed}
        rivals={rivals}
        struck={wall?.struck ?? []}
        judged={wall !== null}
      />
    </ChallengeShell>
  );
}

/**
 * One component per `ChallengeFormat`. This is the bulk of the client work in
 * the module and it is why `format` is a closed union: anything not on the list
 * is not shippable.
 */
function Surface({
  challenge,
  seed,
  level,
  twist,
  live,
  far,
  group,
  map,
  playerId,
  stamp,
  onDone,
}: {
  challenge: Challenge;
  seed: string;
  level: Level;
  twist?: string;
  live: boolean;
  far?: FarPlay;
  group?: GroupView;
  map?: ReactNode;
  playerId: string;
  stamp: { date: string; time: string; playerName: string };
  onDone: (result: SurfaceResult) => void;
}) {
  // The twist reaches the screen as its words. A rule behind one is found by its id.
  const twistIs = (id: string) => twist !== undefined && challenge.twists.find((t) => t.id === id)?.text === twist;
  const twistId = challenge.twists.find((t) => t.text === twist)?.id;

  // Made of the other players, and only the pretend ones are wired up so far.
  if (live && ["allocation", "shell-dig", "letter-hunt"].includes(challenge.format)) {
    return (
      <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
        This one needs the whole group, and it isn&apos;t ready for a real season yet.
      </p>
    );
  }

  switch (challenge.format) {
    case "cipher":
      return <BreakTheCode seed={seed} names={RIVALS} missesCount={twistIs("A84-t2")} onDone={onDone} />;
    case "tilt-balance":
      return <SteadyHands seed={seed} names={RIVALS} onDone={onDone} />;
    case "peer-quiz":
      return live ? (
        <LiveWhoSaid
          me={playerId}
          part={group?.todo === "two" ? "two" : "one"}
          taken={group?.taken ?? []}
          quiz={group?.quiz ?? []}
          names={group?.names ?? {}}
          onDone={onDone}
        />
      ) : (
        <WhoSaidWhat
          answers={DEMO_ANSWERS}
          about={DEMO_ABOUT}
          seed={seed}
          names={RIVALS}
          onDone={onDone}
        />
      );
    case "caption":
      return live ? (
        <LiveCaption
          seed={seed}
          twistId={twistId}
          part={group?.todo === "two" ? "two" : "one"}
          captions={group?.captions ?? []}
          onDone={onDone}
        />
      ) : (
        <BestCaption seed={seed} twistId={twistId} names={RIVALS} onDone={onDone} />
      );
    case "ordering": {
      if (live) {
        return (
          <ReadTheRoom
            question={group?.question ?? roomQuestion(seed)}
            start={group?.list ?? []}
            nameOf={(id) => group?.names[id] ?? "A player"}
            me={playerId}
            onDone={(order) => onDone({ score: 0, answer: { kind: "order", order } })}
          />
        );
      }
      // Trying it alone, the pretend players put their lists in at random.
      const everyone = [ME, ...RIVALS];
      const withMe = twistIs("A87-t1");
      return (
        <ReadTheRoom
          question={roomQuestion(seed)}
          start={roomList(seed, everyone, ME, withMe)}
          nameOf={(id) => id}
          me={ME}
          after="The pretend players have put theirs in. The group's order is next."
          onDone={(order) => {
            const theirs = RIVALS.map((r) => ({ r, order: seededOrder(roomList(seed, everyone, r, withMe), `${seed}:${r}`) }));
            const group = groupOrder([order, ...theirs.map((t) => t.order)]);
            onDone({
              score: placesOut(order, group),
              rivals: Object.fromEntries(theirs.map((t) => [t.r, placesOut(t.order, group)])),
            });
          }}
        />
      );
    }
    case "group-guess":
      return live ? (
        <CrowdNumber
          half={twistIs("A82-t1")}
          twistId={twistId}
          onDone={(value) => onDone({ score: 0, answer: { kind: "number", value } })}
        />
      ) : (
        <CrowdNumber
          half={twistIs("A82-t1")}
          twistId={twistId}
          after="The pretend players have picked theirs. Where it landed is next."
          onDone={(value) => {
            const theirs = pretendScores(`${seed}:crowd`, RIVALS, 5, 60);
            const mark = crowdMark([value, ...Object.values(theirs)], twistId);
            const off = (v: number) => Math.round(Math.abs(v - mark) * 10) / 10;
            onDone({
              score: off(value),
              rivals: Object.fromEntries(Object.entries(theirs).map(([r, v]) => [r, off(v)])),
            });
          }}
        />
      );
    case "rare-pick": {
      const questions = uniqueQuestions(seed);
      if (live) {
        return (
          <AmIUnique
            questions={questions}
            seconds={uniqueSeconds(twistId)}
            twistId={twistId}
            onDone={(picks) => onDone({ score: 0, answer: { kind: "unique", picks } })}
          />
        );
      }
      // Trying it alone, the pretend players have already picked, mostly the obvious
      // answers, and every other one of them is in your tribe.
      const theirs = pretendPicks(seed, RIVALS);
      const tribeOf = Object.fromEntries([ME, ...RIVALS].map((n, i) => [n, i % 2 === 0 ? "red" : "blue"]));
      const scoreAll = (picks: (string | null)[]) => uniqueScores(questions, { ...theirs, [ME]: picks }, tribeOf, twistId);
      const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
      return (
        <AmIUnique
          questions={questions}
          seconds={uniqueSeconds(twistId)}
          twistId={twistId}
          after="The pretend players had picked theirs already. The ladder is next."
          score={(picks) => ({
            points: scoreAll(picks)[ME],
            others: picks.map((p, i) => (p ? RIVALS.filter((r) => theirs[r][i] === p).length : 0)),
          })}
          onDone={(picks) => {
            const all = scoreAll(picks);
            onDone({ score: sum(all[ME]), rivals: Object.fromEntries(RIVALS.map((r) => [r, sum(all[r])])) });
          }}
        />
      );
    }
    case "allocation":
      return <PickTarget seed={seed} twistId={twistId} names={RIVALS} recap={challenge.copy.recap} />;
    case "pairs":
      return (
        <Pairs
          board={pairsBoard(seed, twistIs("A02-t1"))}
          missMs={twistIs("A02-t2") ? PAIRS_MISS_MS.dear : PAIRS_MISS_MS.usual}
          onDone={onDone}
        />
      );
    case "fire-paths":
      return <CarryTheFire board={fireBoard(seed, level)} onDone={onDone} />;
    case "island-bridges":
      return <BuildTheBridges board={bridgeBoard(seed)} onDone={onDone} />;
    case "rope-tangle":
      return <UntangleTheRopes board={ropeBoard(seed, level)} onDone={onDone} />;
    case "eel-pool":
      return <FreeTheEels pool={eelPool(seed, level)} onDone={onDone} />;
    case "crab-beach":
      return <HiddenCrabs beach={crabBeach(seed, level)} onDone={onDone} />;
    case "reaction":
      return challenge.scoring === "fastest" ? (
        <BeatTheLight waits={lightWaits(seed, twistIs("A64-t2"))} requeue={twistIs("A64-t1")} onDone={onDone} />
      ) : (
        <StopOnMark marks={markRun(seed, twistIs("A63-t2"))} reversed={twistIs("A63-t1")} onDone={onDone} />
      );
    case "sequence-memory":
      return <TapBack rounds={lightSequence(seed)} onDone={onDone} />;
    case "hold":
      return <ChaseTheCrab seed={seed} names={RIVALS} onDone={onDone} />;
    case "quiz":
      return <TrueOrNot questions={loreRun(seed)} onDone={onDone} />;
    case "guess-number":
      return <OneNumber max={100} target={hiddenNumber(seed)} onDone={onDone} />;
    case "photo-brief":
      return (
        <PhotoBrief
          colour={huntColour(seed, twistId)}
          example={huntExample(twistId)}
          twist={twist}
          stamp={stamp}
          onDone={onDone}
        />
      );
    case "treasure-dig":
      return live ? map : <BuriedTreasure seed={seed} names={RIVALS} recap={challenge.copy.recap} />;
    case "shell-dig":
      return <ShellDig seed={seed} names={RIVALS} recap={challenge.copy.recap} />;
    case "letter-hunt":
      return <LetterHunt seed={seed} names={RIVALS} stamp={stamp} recap={challenge.copy.recap} />;
    case "spot-the-one":
      return (
        <OddOneOut rounds={oddRounds(seed)} slips={oddSlips(twistId)} noZoom={twistIs("A83-t1")} onDone={onDone} />
      );
    case "pattern":
      return (
        <CrackThePattern
          puzzles={patternPuzzles(seed)}
          showAnswers={!live}
          onDone={(result) => onDone(live ? result : { ...result, rivals: pretendScores(`${seed}:pattern`, RIVALS, 8, 17) })}
        />
      );
    case "word-grid":
      return <LongWord grid={letterGrid(seed)} least={shortestWord(twistId)} onDone={onDone} />;
    case "far-photo":
      return far ? <FarLink far={far} /> : <FarDemo seed={seed} names={RIVALS} recap={challenge.copy.recap} />;
    default:
      return (
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
          The {challenge.format} surface is not built yet.
        </p>
      );
  }
}

/** The stamp, and where it put you once the others came in. */
function Submitted({
  challenge,
  instance,
  mine,
  seed,
  rivals,
  struck,
  judged,
}: {
  challenge: Challenge;
  instance: ReturnType<typeof openInstance>;
  mine: Entry;
  seed: string;
  /** Pretend players' scores, where the challenge worked them out. */
  rivals: Record<string, number>;
  /** Pretend players whose photos the wall turned down. */
  struck: string[];
  /** The wall has been over it, so what the app couldn't check is settled. */
  judged: boolean;
}) {
  // Standing in for the other phones. Their numbers are in the same shape as
  // yours, so the ladder below is the real one doing the ranking.
  //
  // What a rival must not inherit from you is whether they finished. Spreading
  // `mine` carried `partial` across to all seven, so one player stopping two
  // ticks short told the engine that nobody had finished and the no-completion
  // ladder fired on every entry.
  const rivalEntries = holdRivals(seed, RIVALS).map((r, i) => {
    const score =
      rivals[r.name] ??
      (challenge.format === "photo-brief"
        ? 60_000 + r.lastsMs * 2
        : PUZZLES.includes(challenge.format)
          ? 90_000 + r.lastsMs
          : rivalScore(challenge.scoring, r.lastsMs, mine.score ?? 0));
    const entry = scoreEntry(
      {
        ...mine,
        status: "submitted",
        id: `rival-${i}`,
        playerId: r.name,
        partial: false,
        submittedAt: new Date(Date.parse(instance.opensAt) + (i + 1) * 3_600_000).toISOString(),
      },
      score,
      // Twenty puzzles take minutes, so a pretend player's time has to as well or they'd win every tie.
      challenge.format === "pattern" ? 240_000 + ((r.lastsMs * 7) % 300_000) : r.lastsMs % 50_000,
    );
    return struck.includes(r.name) ? strikeEntry(entry) : entry;
  });

  const entries = [mine, ...rivalEntries];
  const result = settleChallenge({
    instance,
    challenge,
    entries,
    settledAt: instance.deadlineAt,
  });
  // Finishing beats not finishing, the same as it does for immunity. Without this a
  // guess one over the number sat at the top of the ladder it was out of.
  const options = { mode: challenge.scoring, normalise: challenge.normalise, seed, tiePolicy: "break" } as const;
  const unfinished = entries.filter((e) => e.partial && e.status !== "struck");
  const ladder = rankEntries(entries.filter((e) => !unfinished.includes(e)), options);
  const short = rankEntries(unfinished, options).standings;
  const safe = result.immunePlayerIds.includes(ME);
  const first = ladder.standings.some((s) => s.playerId === ME && s.rank === 1 && s.state === "scored");
  const won = wonNews({ challenge: challenge.name, top: first || safe, safe: safe ? "self" : null });

  return (
    <div>
      <div className="rounded-2xl border border-leaf/50 bg-leaf/10 p-5">
        <p className="text-[0.7rem] tracking-[0.16em] text-leaf uppercase">Your entry is in</p>
        <p className="mt-2 text-txt">
          Stamped {mine.stamp.date} at {mine.stamp.time}. That stamp is what counts, not when
          it finished uploading.
          {mine.status === "struck" ? " The group turned it down, so it doesn't count." : ""}
        </p>
      </div>

      {!judged && mine.autoChecks && mine.autoChecks.length > 0 ? (
        <AutoChecks checks={mine.autoChecks} />
      ) : null}

      <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
          Where that put you
        </p>
        <ol className="mt-3 space-y-2">
          {[...ladder.standings, ...short].map((s) => (
            <li
              key={s.playerId}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                s.playerId === ME ? "bg-gold/15 font-semibold text-sand" : "text-txt"
              }`}
            >
              <span>
                <span className="mr-3 text-mute tabular-nums">{short.includes(s) ? "–" : s.rank}</span>
                {s.playerId === ME ? "You" : s.playerId}
              </span>
              <span className="text-mute tabular-nums">
                {s.state !== "scored"
                  ? "turned down"
                  : short.includes(s)
                    ? describeShort(challenge.scoring, s.value)
                    : describeValue(challenge.scoring, s.value, challenge.format, entries.find((e) => e.playerId === s.playerId)?.secondary)}
              </span>
            </li>
          ))}
        </ol>
        {challenge.format === "pattern" ? (
          <p className="mt-3 text-xs text-mute">If two people get the same number right, the quicker one goes first.</p>
        ) : null}
        {ladder.tieBreaks.length > 0 ? (
          <p className="mt-3 text-xs text-mute">
            A dead heat was separated on {ladder.tieBreaks[0].brokenBy.replace(/-/g, " ")}.
          </p>
        ) : null}
      </div>

      {won ? <WinnerFuss won={won} bringUp /> : null}

      <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The host&apos;s recap</p>
        <p className="mt-2 text-txt">{challenge.copy.recap}</p>
        <p className="mt-2 text-sm text-mute">{result.summary}</p>
      </div>
    </div>
  );
}

/**
 * What the app worked out on its own, before anybody looked at it.
 *
 * Shown to the player because this is what the bunker reads first, and a
 * player who can see the checks knows what a dispute would be about. A twist
 * check still running says so rather than showing a guessed tick.
 */
function AutoChecks({ checks }: { checks: AutoCheck[] }) {
  const shown = checks.filter((c) => c.verdict !== "not-applicable");
  if (shown.length === 0) return null;

  const mark = { pass: "✓", fail: "✕", pending: "·", "not-applicable": "" } as const;
  const colour = {
    pass: "text-leaf",
    fail: "text-fire",
    pending: "text-mute",
    "not-applicable": "text-mute",
  } as const;

  return (
    <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
        What the app checked
      </p>
      <ul className="mt-3 space-y-2">
        {shown.map((c) => (
          <li key={c.name} className="flex gap-3 text-sm">
            <span className={`w-3 shrink-0 ${colour[c.verdict]}`}>{mark[c.verdict]}</span>
            <span className="text-txt">{c.note}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-mute">{checksSummary(checks)}</p>
    </div>
  );
}

/** Rival numbers in the right shape and the right ballpark for the mode. */
function rivalScore(
  mode: Challenge["scoring"],
  noise: number,
  mineScore: number,
): number {
  switch (mode) {
    case "longest":
      return noise;
    case "fastest":
      return 20_000 + (noise % 40_000);
    case "closest":
      return noise % 30;
    default:
      return Math.max(0, Math.round((noise % 11) - 2) + Math.max(1, mineScore - 2));
  }
}

/** What to put beside somebody who had a go and didn't finish. */
function describeShort(mode: Challenge["scoring"], value: number | null): string {
  if (mode === "closest") return "went over";
  if (mode === "fastest") return "didn't finish";
  return describeValue(mode, value);
}

/** One go, said the way the player would say it. */
function describeGo(challenge: Challenge, score: number): string {
  if (challenge.format === "sequence-memory" || challenge.format === "spot-the-one") {
    return `${score} ${score === 1 ? "round" : "rounds"}`;
  }
  if (challenge.format === "word-grid") return `${score} letters`;
  if (challenge.format === "tilt-balance" || challenge.format === "hold") return `${(score / 1000).toFixed(1)} seconds`;
  if (challenge.scoring === "highest") return `${score} points`;
  return describeValue(challenge.scoring, score);
}

const minutes = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** `tookMs` is only said where it splits a tie and people would wonder, like Crack the Pattern. */
export function describeValue(
  mode: Challenge["scoring"],
  value: number | null,
  format?: Challenge["format"],
  tookMs?: number | null,
): string {
  if (value === null) return "—";
  if (format === "pattern" && tookMs) return `${value} right in ${minutes(tookMs)}`;
  if (format === "far-photo") return kmWords(value);
  if (format === "treasure-dig") return `${value} ${value === 1 ? "bag" : "bags"}`;
  if (format === "letter-hunt") return `${value} out of 100`;
  if (format === "spot-the-one") return `${value} ${value === 1 ? "round" : "rounds"}`;
  if (format === "word-grid") return `${value} letters`;
  if (format === "ordering") return value === 0 ? "spot on" : `${value} ${value === 1 ? "place" : "places"} off`;
  if (format === "peer-quiz" || format === "pattern") return `${value} right`;
  if (format === "caption" || format === "rare-pick") return `${value} ${value === 1 ? "point" : "points"}`;
  // A reaction time is over before the first second is.
  if (mode === "fastest" && value < 10_000) return `${(value / 1000).toFixed(2)}s`;
  if (mode === "longest" || mode === "fastest") {
    return minutes(value);
  }
  if (mode === "closest") return `${value} off`;
  if (mode === "fewest") return value === 0 ? "no hints" : `${value} ${value === 1 ? "hint" : "hints"}`;
  return String(value);
}
