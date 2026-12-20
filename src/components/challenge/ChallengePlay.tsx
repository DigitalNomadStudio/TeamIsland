"use client";

import { useState } from "react";
import {
  PAIRS_MISS_MS,
  WORD_LEAST,
  aboutQuestions,
  asksFor,
  captionScene,
  captionsShutAt,
  checksSummary,
  cipherPuzzle,
  everybodyIn,
  hasScreen,
  hiddenNumber,
  holdRivals,
  letterGrid,
  lightSequence,
  lightWaits,
  loreRun,
  markRun,
  oddRounds,
  openInstance,
  pairsBoard,
  rankEntries,
  revealTogether,
  roomList,
  roomQuestion,
  runAutoChecks,
  scoreEntry,
  scoreTogether,
  scoredTogether,
  settleChallenge,
  stampEntry,
  submitEntry,
  targetsFor,
  type Answer,
  type AutoCheck,
  type Challenge,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";
import { ChallengeShell } from "./ChallengeShell";
import { DEMO_CAPTIONS, demoCaptionId, rivalAnswer } from "./demoRivals";
import { RevealPanel } from "./RevealPanel";
import { BeatTheLight } from "./surfaces/BeatTheLight";
import { BestCaption, RankCaptions } from "./surfaces/BestCaption";
import { BreakTheCode } from "./surfaces/BreakTheCode";
import { CrowdNumber } from "./surfaces/CrowdNumber";
import { HoldOn } from "./surfaces/HoldOn";
import { LongWord } from "./surfaces/LongWord";
import { OddOneOut } from "./surfaces/OddOneOut";
import { Pairs } from "./surfaces/Pairs";
import { PhotoBrief } from "./surfaces/PhotoBrief";
import { OneNumber } from "./surfaces/OneNumber";
import { ReadTheRoom } from "./surfaces/ReadTheRoom";
import { SecretShots } from "./surfaces/SecretShots";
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
  /** The stamped picture, small, for a challenge that needs the camera. */
  photo?: string;
}

/**
 * What a surface hands back: its number, or the player's answer when there is no
 * number until everybody has answered.
 */
export type Handed = SurfaceResult | { answer: Answer };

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
  /** Who you are, and everybody doing this one, for the challenges about the other players. */
  me: string;
  players: { id: string; name: string }[];
  /** Resolves to a refusal in plain words, or null once the entry is in. */
  onSubmit: (handed: Handed & { twistMet: boolean }) => Promise<string | null>;
}

/** Standing in for live reads from the other phones. */
const RIVALS = ["Mia", "Jonno", "Priya", "Tane", "Dek", "Rosa", "Yusuf"];
const ME = "you";

const WINDOW = {
  opensAt: "2027-02-05T09:00:00.000Z",
  deadlineAt: "2027-02-08T09:00:00.000Z",
};

/** `ranking` is the demo's only: in a live season it happens another day. */
type Stage = "drop" | "brief" | "playing" | "ranking" | "done";

/**
 * Moves a player through one challenge: the drop, the brief, the surface, the
 * stamp.
 *
 * Every rule on the way is the module's. This component picks which surface to
 * render for the challenge's `format` and then hands the number it gets back to
 * `submitEntry`, `scoreEntry` and `settleChallenge` — it does not decide what a
 * score means, which way the mode ranks, or who is safe.
 */
export function ChallengePlay({ challenge, live }: { challenge: Challenge; live?: LivePlay }) {
  const [stage, setStage] = useState<Stage>("drop");
  const [mine, setMine] = useState<Entry | null>(null);
  /** When Start was pressed, for the stamp preview in a live season. Read in the handler, never in render. */
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  const instance = live?.instance ?? openInstance({
    id: `demo-${challenge.id}`,
    seasonId: "demo",
    challenge,
    periodIndex: 3,
    kind: "immunity",
    awardsImmunity: true,
    opensAt: WINDOW.opensAt,
    deadlineAt: WINDOW.deadlineAt,
    scope: "whole-game",
    eligiblePlayerIds: [ME, ...RIVALS],
    seed: `demo-seed-${challenge.id}`,
  });

  const seed = instance.seed as string;

  // The demo season sits in its own week, so the entry is stamped inside that
  // window rather than at the real now — which would be months before the
  // challenge opened, and `checkEntry` would rightly refuse it.
  const takenAt = live
    ? (startedAt ?? instance.opensAt)
    : new Date((Date.parse(instance.opensAt) + Date.parse(instance.deadlineAt)) / 2).toISOString();
  const step = live?.step ?? "Week 3 · Immunity";
  const me = live?.me ?? ME;
  const players = live?.players ?? instance.eligiblePlayerIds.map((id) => ({ id, name: id === ME ? "You" : id }));
  // A caption has to be in by halfway, so that is the time the writer is shown.
  const closesAt = challenge.format === "caption" ? captionsShutAt(instance) : instance.deadlineAt;

  function begin() {
    if (live) setStartedAt(new Date().toISOString());
    setStage("playing");
  }

  async function finish(handed: Handed) {
    if (live) {
      if (sending) return;
      setSending(true);
      setRefused(null);
      try {
        // The parent swaps this screen for the results once the server has it.
        setRefused(await live.onSubmit({ ...handed, twistMet: true }));
      } catch {
        setRefused("No signal. Your go has not been sent. Try again in a moment.");
      } finally {
        setSending(false);
      }
      return;
    }
    const result = "answer" in handed ? null : handed;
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
      partial: result?.partial,
    });
    if (!entry) return;
    const scored: Entry =
      "answer" in handed
        ? { ...entry, answer: handed.answer.kind === "caption" ? { ...handed.answer, id: "mine" } : handed.answer }
        : scoreEntry(entry, handed.score, handed.secondary);
    setMine({
      ...scored,
      autoChecks: runAutoChecks({ entry: scored, instance, challenge }),
    });
    setStage(scored.answer?.kind === "caption" ? "ranking" : "done");
  }

  function rankInDemo(ranking: string[]) {
    if (mine?.answer?.kind !== "caption") return;
    setMine({ ...mine, answer: { ...mine.answer, ranking } });
    setStage("done");
  }

  if (stage === "drop") {
    return (
      <ChallengeShell
        name={challenge.name}
        twist={instance.twist}
        deadlineAt={closesAt}
        step={step}
      >
        <div className="rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">From the host</p>
          <p className="mt-2 text-xl leading-snug text-txt">{challenge.copy.drop}</p>
        </div>
        <button
          type="button"
          onClick={() => setStage("brief")}
          className="mt-6 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          What do I have to do?
        </button>
        <p className="mt-4 text-center text-sm text-mute">
          This lands as a notification. The twist does not exist anywhere readable until the
          moment it drops.
        </p>
      </ChallengeShell>
    );
  }

  if (stage === "brief") {
    return (
      <ChallengeShell
        name={challenge.name}
        twist={instance.twist}
        deadlineAt={closesAt}
        step={step}
      >
        <p className="text-lg leading-snug text-txt">{challenge.copy.brief}</p>

        <dl className="mt-6 space-y-4">
          <div>
            <dt className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
              What counts as proof
            </dt>
            <dd className="mt-1 text-txt">{challenge.copy.proof}</dd>
          </div>
          {challenge.safetyNote ? (
            <div>
              <dt className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
                Before you start
              </dt>
              <dd className="mt-1 text-txt">{challenge.safetyNote}</dd>
            </div>
          ) : null}
        </dl>

        <button
          type="button"
          onClick={begin}
          className="mt-8 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          Start
        </button>
        <p className="mt-4 text-center text-sm text-mute">
          {challenge.attempts === "one" ? "One go." : "As many goes as you like, and your best one counts."} Works with
          no signal once it is open.
        </p>
      </ChallengeShell>
    );
  }

  if (stage === "playing") {
    return (
      <ChallengeShell
        name={challenge.name}
        twist={instance.twist}
        deadlineAt={closesAt}
        step={step}
      >
        <Surface
          challenge={challenge}
          instance={instance}
          me={me}
          players={players}
          stamp={{
            date: takenAt.slice(0, 10),
            time: takenAt.slice(11, 16),
            playerName: live?.playerName ?? "You",
          }}
          onDone={(handed) => void finish(handed)}
        />
        {sending ? <p className="mt-4 text-center text-sm text-mute">Sending it in…</p> : null}
        {refused ? <p className="mt-4 rounded-xl border border-fire p-3 text-sm text-fire">{refused}</p> : null}
      </ChallengeShell>
    );
  }

  if (stage === "ranking") {
    return (
      <ChallengeShell name={challenge.name} twist={instance.twist} deadlineAt={instance.deadlineAt} step={step}>
        <p className="mb-4 rounded-xl border border-edge bg-night-2 p-3 text-sm text-mute">
          In a season you come back for this part, once captions have shut.
        </p>
        <RankCaptions
          scene={captionScene(seed)}
          captions={DEMO_CAPTIONS.map((text, i) => ({ id: demoCaptionId(i), text }))}
          onDone={rankInDemo}
        />
      </ChallengeShell>
    );
  }

  return (
    <ChallengeShell
      name={challenge.name}
      twist={instance.twist}
      deadlineAt={instance.deadlineAt}
      step={step}
    >
      <Submitted challenge={challenge} instance={instance} mine={mine as Entry} seed={seed} />
    </ChallengeShell>
  );
}

/**
 * One component per `ChallengeFormat`. This is the bulk of the client work in
 * the module and it is why `format` is a closed union: anything not on the list
 * is not shippable. Every format in `PLAYABLE_FORMATS` has to be here or this
 * does not compile, and the draw deals nothing that is not in it.
 */
function Surface({
  challenge,
  instance,
  me,
  players,
  stamp,
  onDone,
}: {
  challenge: Challenge;
  instance: ChallengeInstance;
  me: string;
  players: { id: string; name: string }[];
  stamp: { date: string; time: string; playerName: string };
  onDone: (handed: Handed) => void;
}) {
  const { format } = challenge;
  const { twistId } = instance;
  const seed = instance.seed as string;
  const twistIs = (id: string) => twistId === id;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "A player";
  const everybody = everybodyIn(instance);
  const onAnswer = (answer: Answer) => onDone({ answer });

  if (!hasScreen(format)) {
    return (
      <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">This one cannot be played yet.</p>
    );
  }

  switch (format) {
    case "peer-quiz":
      return (
        <WhoSaidWhat
          questions={aboutQuestions(seed)}
          asks={asksFor(seed, everybody, me)}
          nameOf={nameOf}
          noBlanks={twistIs("A09-t2")}
          onDone={onAnswer}
        />
      );
    case "caption":
      return (
        <BestCaption
          scene={captionScene(seed)}
          twistId={twistId}
          otherNames={players.filter((p) => p.id !== me).map((p) => p.name)}
          onDone={onAnswer}
        />
      );
    case "allocation":
      return (
        <SecretShots
          targets={targetsFor(instance, me).map((id) => ({ id, name: nameOf(id) }))}
          twistId={twistId}
          onDone={onAnswer}
        />
      );
    case "group-guess":
      return <CrowdNumber half={twistIs("A82-t1")} twistId={twistId} onDone={onAnswer} />;
    case "ordering":
      return (
        <ReadTheRoom
          question={roomQuestion(seed)}
          start={roomList(seed, everybody, me, twistIs("A87-t1"))}
          nameOf={nameOf}
          me={me}
          onDone={onAnswer}
        />
      );
    case "spot-the-one":
      return <OddOneOut rounds={oddRounds(seed)} noZoom={twistIs("A83-t1")} onDone={onDone} />;
    case "cipher":
      return (
        <BreakTheCode
          puzzle={cipherPuzzle(seed)}
          noNotes={twistIs("A84-t1")}
          oneGuess={twistIs("A84-t2")}
          onDone={onDone}
        />
      );
    case "word-grid":
      return (
        <LongWord
          grid={letterGrid(seed)}
          least={twistIs("A85-t1") ? WORD_LEAST.twist : WORD_LEAST.usual}
          onDone={onDone}
        />
      );
    case "tilt-balance":
      return <SteadyHands seed={seed} onDone={onDone} />;
    case "pairs":
      return (
        <Pairs
          board={pairsBoard(seed, twistIs("A02-t1"))}
          missMs={twistIs("A02-t2") ? PAIRS_MISS_MS.dear : PAIRS_MISS_MS.usual}
          onDone={onDone}
        />
      );
    case "reaction":
      return challenge.scoring === "fastest" ? (
        <BeatTheLight waits={lightWaits(seed, twistIs("A64-t2"))} requeue={twistIs("A64-t1")} onDone={onDone} />
      ) : (
        <StopOnMark marks={markRun(seed, twistIs("A63-t2"))} reversed={twistIs("A63-t1")} onDone={onDone} />
      );
    case "sequence-memory":
      return <TapBack rounds={lightSequence(seed)} onDone={onDone} />;
    case "hold":
      return <HoldOn rivals={holdRivals(seed, RIVALS)} onDone={onDone} />;
    case "quiz":
      return <TrueOrNot questions={loreRun(seed)} onDone={onDone} />;
    case "guess-number":
      return <OneNumber max={100} target={hiddenNumber(seed)} onDone={onDone} />;
    case "photo-brief":
      return (
        <PhotoBrief
          checklist={challenge.checklist ?? ["The brief, met"]}
          twist={instance.twist}
          stamp={stamp}
          onDone={onDone}
        />
      );
    default: {
      const missing: never = format;
      return missing;
    }
  }
}

/** The stamp, and where it put you once the others came in. */
function Submitted({
  challenge,
  instance,
  mine,
  seed,
}: {
  challenge: Challenge;
  instance: ReturnType<typeof openInstance>;
  mine: Entry;
  seed: string;
}) {
  // Standing in for the other phones. Their numbers are in the same shape as
  // yours, so the ladder below is the real one doing the ranking.
  //
  // What a rival must not inherit from you is whether they finished. Spreading
  // `mine` carried `partial` across to all seven, so one player stopping two
  // ticks short told the engine that nobody had finished and the no-completion
  // ladder fired on every entry.
  const ceiling = challenge.checklist?.length;
  const { format } = challenge;
  const rivalEntries = holdRivals(seed, RIVALS).map((r, i) => {
    const theirs = {
      ...mine,
      id: `rival-${i}`,
      playerId: r.name,
      submittedAt: new Date(Date.parse(instance.opensAt) + (i + 1) * 3_600_000).toISOString(),
    };
    if (scoredTogether(format)) return { ...theirs, answer: rivalAnswer(format, instance, r.name, i) };
    const score = rivalScore(challenge.scoring, r.lastsMs, mine.score ?? 0, ceiling);
    return scoreEntry(
      { ...theirs, partial: ceiling !== undefined && score < ceiling },
      score,
      r.lastsMs % 50_000,
    );
  });

  const entries = scoreTogether([mine, ...rivalEntries], challenge, instance);
  const reveal = revealTogether(entries, challenge, instance, (id) => (id === ME ? "You" : id));
  const result = settleChallenge({
    instance,
    challenge,
    entries,
    settledAt: instance.deadlineAt,
  });
  const ladder = rankEntries(entries, {
    mode: challenge.scoring,
    normalise: challenge.normalise,
    eligiblePlayerIds: instance.eligiblePlayerIds,
    seed,
    tiePolicy: "break",
  });
  const safe = result.immunePlayerIds.includes(ME);

  return (
    <div>
      <div className="rounded-2xl border border-leaf/50 bg-leaf/10 p-5">
        <p className="text-[0.7rem] tracking-[0.16em] text-leaf uppercase">Your entry is in</p>
        <p className="mt-2 text-txt">
          Stamped {mine.stamp.date} at {mine.stamp.time}. That stamp is what counts, not when
          it finished uploading.
        </p>
      </div>

      {mine.autoChecks && mine.autoChecks.length > 0 ? (
        <AutoChecks checks={mine.autoChecks} />
      ) : null}

      <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
          Where that put you
        </p>
        <ol className="mt-3 space-y-2">
          {ladder.standings.slice(0, 8).map((s) => (
            <li
              key={s.playerId}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                s.playerId === ME ? "bg-gold/15 font-semibold text-sand" : "text-txt"
              }`}
            >
              <span>
                <span className="mr-3 text-mute tabular-nums">{s.rank}</span>
                {s.playerId === ME ? "You" : s.playerId}
                {entries.find((e) => e.playerId === s.playerId)?.partial ? (
                  <span className="ml-2 text-xs font-normal text-mute">{shortOf(format)}</span>
                ) : null}
              </span>
              <span className="text-mute tabular-nums">
                {s.state === "scored" ? describeValue(challenge.scoring, s.value) : "no entry"}
              </span>
            </li>
          ))}
        </ol>
        {ladder.tieBreaks.length > 0 ? (
          <p className="mt-3 text-xs text-mute">
            A dead heat was separated on {ladder.tieBreaks[0].brokenBy.replace(/-/g, " ")}.
          </p>
        ) : null}
      </div>

      {reveal ? <RevealPanel reveal={reveal} /> : null}

      <div
        className={`mt-5 rounded-2xl border p-5 ${
          safe ? "border-gold bg-gold/10" : "border-edge bg-night-2"
        }`}
      >
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
          {safe ? "You cannot be voted out" : "The host's recap"}
        </p>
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

/**
 * Rival numbers in the right shape and the right ballpark for the mode.
 *
 * `ceiling` is the top score the mode allows — the number of things on the
 * checklist. Without it a three-item checklist was handing out nines.
 */
function rivalScore(
  mode: Challenge["scoring"],
  noise: number,
  mineScore: number,
  ceiling?: number,
): number {
  switch (mode) {
    case "longest":
      return noise;
    case "fastest":
      return 20_000 + (noise % 40_000);
    case "closest":
      return noise % 30;
    default: {
      const base = Math.max(0, Math.round((noise % 11) - 2) + Math.max(1, mineScore - 2));
      return ceiling === undefined ? base : base % (ceiling + 1);
    }
  }
}

/** Why an entry sits below everybody who finished, whatever its number says. */
export function shortOf(format: Challenge["format"]): string {
  if (format === "caption") return "never ranked the others";
  if (format === "guess-number") return "went over";
  return "did not finish";
}

export function describeValue(mode: Challenge["scoring"], value: number | null): string {
  if (value === null) return "—";
  // A reaction time is over before the first second is.
  if (mode === "fastest" && value < 10_000) return `${(value / 1000).toFixed(2)}s`;
  if (mode === "longest" || mode === "fastest") {
    const total = Math.floor(value / 1000);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }
  if (mode === "closest") return `${value} off`;
  if (mode === "peerVote") return value === 1 ? "1 point" : `${value} points`;
  if (mode === "mostCorrect") return `${value} right`;
  if (mode === "survival") return value === 1 ? "1 round" : `${value} rounds`;
  return String(value);
}
