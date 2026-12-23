"use client";

/**
 * The finale on a phone: what it looks like at each step. Knows no database and
 * keeps no clock: the live screen hands it the documents as they stand, and the
 * buttons call back to whatever runs it. That is what lets the same screen run a
 * real season and, one day, a pretend one on the Try it page.
 *
 * In person is this same screen on the big screen, run from one device.
 */
import { useState } from "react";
import Link from "next/link";
import { WORDS_MAX, wordsOf, type Finale, type FinaleStage, type Readiness } from "@/modules/finale-sponsors";
import type { BallotCheck, DiceThrow, LiveCouncil } from "@/modules/voting";
import { Face } from "@/components/faces/Face";
import { FlameTally, HostLine, Note, Shell, VoteCard } from "@/components/council/parts";

export type Answer = { ok: boolean; message?: string };

export interface FinaleActions {
  open: () => Promise<Answer>;
  say: (body: string) => Promise<Answer>;
  openVote: () => Promise<Answer>;
  vote: (candidateId: string) => Promise<BallotCheck>;
  readNow: () => Promise<Answer>;
}

export interface FinaleViewProps {
  seasonId: string;
  stage: FinaleStage;
  readiness: Readiness;
  finale: Finale | null;
  live: LiveCouncil | null;
  me: string;
  /** The organiser or an offsider. They move the finale on. */
  runsIt: boolean;
  nameOf: (id: string) => string;
  /** The caller's own jury vote this round, if they have cast one. */
  myVote: string | null;
  hostName: string;
  /** What the host says as the first jury vote is read. */
  juryLine: string;
  /** What the host says to the winner. */
  winnerLine: string;
  /** The prize, as the organiser set it, or null. */
  prizeLine: string | null;
  exileChampionId?: string;
  actions: FinaleActions;
}

const STEP = "The finale";

function Button({
  onClick,
  busy,
  children,
  quiet = false,
  disabled = false,
}: {
  onClick: () => void;
  busy: boolean;
  children: string;
  quiet?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      className={
        quiet
          ? "mt-4 w-full rounded-full border border-edge py-3 text-sand hover:border-gold disabled:opacity-40"
          : "mt-6 w-full rounded-full bg-gold py-4 font-semibold text-night disabled:opacity-40"
      }
    >
      {busy ? "One moment" : children}
    </button>
  );
}

function Problem({ text }: { text: string | null }) {
  return text ? <p className="mt-4 text-center text-sm text-fire">{text}</p> : null;
}

/** A finalist, with what they said to the jury underneath. */
function FinalistCard({ id, name, words, you }: { id: string; name: string; words?: string; you: boolean }) {
  return (
    <li className="rounded-2xl border border-edge bg-night-2 p-4">
      <p className="flex items-center gap-3">
        <Face id={id} name={name} />
        <span className="font-semibold text-sand">{name}</span>
        {you ? <span className="text-[11px] tracking-wide text-mute uppercase">That&rsquo;s you</span> : null}
      </p>
      <p className={`mt-3 leading-snug whitespace-pre-line ${words ? "text-txt" : "text-mute italic"}`}>
        {words ? `“${words}”` : "Nothing to the jury yet."}
      </p>
    </li>
  );
}

function JuryList({ ids, nameOf, championId }: { ids: string[]; nameOf: (id: string) => string; championId?: string }) {
  return (
    <div className="mt-6">
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The jury · {ids.length}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {ids.map((id) => (
          <li key={id} className="rounded-full border border-edge bg-night-2 px-3 py-1 text-sm text-sand">
            {nameOf(id)}
            {id === championId ? <span className="text-mute"> · Exile Island champion</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The torch still burning. The opposite of the one council puts out. */
function LitTorch() {
  return (
    <div className="finale-glow relative mx-auto h-[150px] w-16" aria-hidden>
      <div className="absolute bottom-0 left-1/2 h-[76px] w-[6px] -translate-x-1/2 rounded-sm bg-gradient-to-r from-[#6b4720] via-[#b07a3c] to-[#6b4720]" />
      <div className="absolute bottom-[72px] left-1/2 h-[10px] w-[22px] -translate-x-1/2 rounded-[3px] bg-[#4a3015]" />
      <div className="flame flame-lit absolute bottom-[80px] left-1/2 h-[62px] w-[38px] -translate-x-1/2" />
    </div>
  );
}

export function FinaleView(props: FinaleViewProps) {
  const { stage, readiness, finale, live, me, runsIt, nameOf, actions } = props;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);

  async function run(step: () => Promise<Answer>, after?: () => void) {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await step();
      setProblem(answer.ok ? null : (answer.message ?? "That did not go through."));
      if (answer.ok) after?.();
    } catch {
      setProblem("No signal. That did not go through; try again.");
    } finally {
      setBusy(false);
    }
  }

  const finalistIds = finale?.finalistIds ?? readiness.finalistIds;
  const juryIds = (finale?.jury ?? readiness.jury).map((s) => s.playerId);
  const amFinalist = finalistIds.includes(me);
  const amJuror = juryIds.includes(me);

  // ---------- Not yet ----------
  if (stage === "not-yet") {
    return (
      <Shell step={STEP} title="Not yet">
        <Note>{readiness.reason ?? "The finale opens once the last torch has gone out."}</Note>
        {readiness.finalistIds.length > 0 ? (
          <p className="mt-4 text-mute">Still in: {readiness.finalistIds.map(nameOf).join(", ")}.</p>
        ) : null}
      </Shell>
    );
  }

  // ---------- Ready, waiting on whoever runs it ----------
  if (stage === "ready") {
    return (
      <Shell step={STEP} title={`The last ${readiness.finalistIds.length}`}>
        <ul className="grid grid-cols-1 gap-3">
          {readiness.finalistIds.map((id) => (
            <li key={id} className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold/10 p-4">
              <Face id={id} name={nameOf(id)} />
              <span className="text-xl text-sand">{nameOf(id)}</span>
            </li>
          ))}
        </ul>
        <JuryList ids={juryIds} nameOf={nameOf} championId={props.exileChampionId} />
        {runsIt ? (
          <>
            {readiness.warning ? <p className="mt-6 text-sm text-gold">{readiness.warning}</p> : null}
            <Button busy={busy} onClick={() => run(actions.open)}>
              Open the finale
            </Button>
            <p className="mt-3 text-center text-sm text-mute">Each finalist gets to say a word to the jury first.</p>
          </>
        ) : (
          <p className="mt-6 text-mute">The finale opens when whoever runs the season is ready. Keep this open.</p>
        )}
        <Problem text={problem} />
      </Shell>
    );
  }

  if (!finale) return null;

  // ---------- A word to the jury ----------
  if (stage === "words") {
    const mine = wordsOf(finale, me)?.body;
    const writing = draft ?? (mine ? null : "");
    return (
      <Shell step={STEP} title="A word to the jury">
        <Note>Each finalist says one thing to the jury, and everybody reads it. Then the jury votes for a winner.</Note>
        {amFinalist ? (
          writing === null ? (
            <Button quiet busy={busy} onClick={() => setDraft(mine ?? "")}>
              Change what I said
            </Button>
          ) : (
            <div className="mt-6">
              <label className="text-[0.7rem] tracking-[0.16em] text-gold uppercase" htmlFor="words">
                Yours
              </label>
              <textarea
                id="words"
                value={writing}
                onChange={(e) => setDraft(e.target.value.slice(0, WORDS_MAX))}
                rows={5}
                placeholder="Why should the jury pick you?"
                className="mt-2 w-full rounded-2xl border border-edge bg-night-2 p-4 text-lg text-txt placeholder:text-mute focus:border-gold focus:outline-none"
              />
              <p className="mt-1 text-right text-xs text-mute">
                {writing.length} of {WORDS_MAX}
              </p>
              <Button busy={busy} disabled={!writing.trim()} onClick={() => run(() => actions.say(writing), () => setDraft(null))}>
                Send to the jury
              </Button>
            </div>
          )
        ) : null}
        <ul className="mt-6 space-y-3">
          {finale.finalistIds.map((id) => (
            <FinalistCard key={id} id={id} name={nameOf(id)} words={wordsOf(finale, id)?.body} you={id === me} />
          ))}
        </ul>
        <JuryList ids={juryIds} nameOf={nameOf} championId={props.exileChampionId} />
        {runsIt ? (
          <>
            <Button busy={busy} onClick={() => run(actions.openVote)}>
              Open the jury vote
            </Button>
            <p className="mt-3 text-center text-sm text-mute">
              {finale.words.length < finale.finalistIds.length
                ? "Anybody who hasn't written goes in without words."
                : "Every finalist has had their say."}
            </p>
          </>
        ) : null}
        <Problem text={problem} />
      </Shell>
    );
  }

  if (!live) return null;
  const c = live.council;
  const isRevote = c.status === "revote";

  // ---------- The votes being read ----------
  if (stage === "reading" && live.reveal) {
    const shown = live.reveal.revealed;
    const current = shown[shown.length - 1];
    const decisive = shown.some((v) => v.decisive) && shown.length < live.reveal.total;
    return (
      <Shell step={`${STEP} · ${isRevote ? "The jury again" : "The jury"}`} title="The votes">
        {current ? (
          shown.length === 1 ? <HostLine name={props.hostName}>{props.juryLine}</HostLine> : null
        ) : (
          <Note>The jury has voted. The votes are read one at a time.</Note>
        )}
        <div className="mt-6 flex min-h-[170px] flex-col items-center justify-center rounded-2xl border border-edge bg-night-2 p-6 text-center">
          {current ? (
            <VoteCard key={current.index} index={current.index} total={live.reveal.total} name={nameOf(current.candidateId)} />
          ) : (
            <p className="text-mute">
              {live.reveal.total === 0 ? "Nobody voted." : `${live.reveal.total} votes. The first is coming.`}
            </p>
          )}
        </div>
        {decisive ? (
          <p className="mt-4 text-center text-sm font-semibold text-gold">That settles it. No vote still to read can change who wins.</p>
        ) : null}
        {shown.length > 0 && shown.length === live.reveal.total ? (
          <p className="mt-4 text-center text-sm text-mute">That is every vote. The count is next.</p>
        ) : null}
        {current ? <FlameTally lines={current.runningTally} nameOf={nameOf} /> : null}
      </Shell>
    );
  }

  // ---------- The winner ----------
  if (stage === "crowned") {
    const winnerId = finale.winnerId ?? live.outcome?.outIds[0];
    if (!winnerId) return null;
    const isMe = winnerId === me;
    const tally = live.outcome?.tally ?? [];
    return (
      <Shell step={`${STEP} · The winner`} title={isMe ? "You win" : `${nameOf(winnerId)} wins`}>
        <div className="finale-rise py-4">
          <LitTorch />
        </div>
        <HostLine name={isMe ? props.hostName : `${props.hostName}, to ${nameOf(winnerId)}`}>{props.winnerLine}</HostLine>
        {props.prizeLine ? (
          <div className="mt-4 rounded-2xl border border-gold/50 bg-gold/10 p-5">
            <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The prize</p>
            <p className="mt-2 text-lg text-sand">{props.prizeLine}</p>
          </div>
        ) : null}
        {live.outcome?.summary ? <p className="mt-4 text-mute">{live.outcome.summary}</p> : null}
        {live.outcome?.dice?.length ? <DiceThrows throws={live.outcome.dice} winnerId={winnerId} nameOf={nameOf} /> : null}
        <ul className="mt-4 space-y-2">
          {tally.map((l) => (
            <li
              key={l.candidateId}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                l.candidateId === winnerId ? "border-gold bg-gold/10" : "border-edge bg-night-2"
              }`}
            >
              <span className="flex items-center gap-3">
                <Face id={l.candidateId} name={nameOf(l.candidateId)} />
                <span className="font-semibold text-sand">{nameOf(l.candidateId)}</span>
              </span>
              <span className="text-sm text-mute">
                {l.votes} {l.votes === 1 ? "vote" : "votes"}
              </span>
            </li>
          ))}
        </ul>
        {props.exileChampionId ? (
          <div className="mt-4 rounded-2xl border border-edge bg-night-2 p-5">
            <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Exile Island champion</p>
            <p className="mt-2 text-lg text-sand">{nameOf(props.exileChampionId)}</p>
            <p className="mt-1 text-sm text-mute">Top of the Exile ladder for the season.</p>
          </div>
        ) : null}
        <p className="mt-6 text-center">
          <Link href={`/season/${props.seasonId}/chats`} className="text-gold underline">
            Back to the chats
          </Link>
        </p>
      </Shell>
    );
  }

  // ---------- The jury votes ----------
  const names = isRevote ? (c.revoteCandidateIds ?? []) : c.candidateIds;
  const voters = c.voterIds.length;
  const inSoFar = Math.min(finale.votesIn, voters);
  const count = (
    <p className="mt-4 text-center text-sm text-mute">
      {inSoFar} of {voters} jury votes in. The votes are read the moment the last one lands.
    </p>
  );
  const lastRound = live.rounds[live.rounds.length - 1];
  const opening = isRevote ? (
    <Note>{lastRound?.outcome.summary ?? "The jury is level. The jurors vote again, between the tied finalists only."}</Note>
  ) : (
    <Note>The jury votes for the winner. One vote each, secret until it is read out.</Note>
  );
  const organiserButton = runsIt ? (
    <>
      <Button quiet busy={busy} onClick={() => run(actions.readNow)}>
        Read the votes now
      </Button>
      <p className="mt-2 text-center text-xs text-mute">For a juror who has gone quiet. Their vote will not count.</p>
    </>
  ) : null;

  if (!amJuror || !c.voterIds.includes(me)) {
    return (
      <Shell step={STEP} title={isRevote ? "The jury votes again" : "The jury votes"}>
        {opening}
        {count}
        <p className="mt-6 text-mute">
          {amFinalist
            ? "Nothing more you can do now. Keep this open: the votes are read here, live."
            : "Keep this open: the votes are read here, live."}
        </p>
        {organiserButton}
        <Problem text={problem} />
      </Shell>
    );
  }

  if (props.myVote && !changing) {
    return (
      <Shell step={STEP} title={isRevote ? "The jury votes again" : "The jury votes"}>
        {opening}
        <div className="mt-6 rounded-2xl border border-gold/40 bg-gold/10 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Your vote is in</p>
          <p className="mt-2 text-2xl text-sand">{nameOf(props.myVote)}</p>
          <p className="mt-2 text-sm text-mute">Nobody can see it, the organiser included. You can change it until the votes are read.</p>
          <Button
            quiet
            busy={busy}
            onClick={() => {
              setPicked(props.myVote);
              setChanging(true);
            }}
          >
            Change my vote
          </Button>
        </div>
        {count}
        {organiserButton}
        <Problem text={problem} />
      </Shell>
    );
  }

  const choice = picked && names.includes(picked) ? picked : null;
  return (
    <Shell step={STEP} title={isRevote ? "Vote again" : "Your vote"}>
      {opening}
      <p className="mt-6 text-sm text-mute">Tap the finalist who should win.</p>
      <ul className="mt-3 space-y-3">
        {names.map((id) => {
          const selected = choice === id;
          const words = wordsOf(finale, id)?.body;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => setPicked(id)}
                aria-pressed={selected}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  selected ? "border-gold bg-gold/15" : "border-edge bg-night-2 hover:border-mute"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Face id={id} name={nameOf(id)} />
                  <span className="font-semibold text-sand">{nameOf(id)}</span>
                  {selected ? <span className="text-[11px] tracking-wide text-gold uppercase">Your pick</span> : null}
                </span>
                {words ? <span className="mt-2 block text-sm leading-snug text-mute">“{words}”</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <Button
        busy={busy}
        disabled={!choice}
        onClick={() => choice && run(() => actions.vote(choice), () => setChanging(false))}
      >
        {choice ? `Vote for ${nameOf(choice)}` : "Pick a finalist"}
      </Button>
      {count}
      {organiserButton}
      <Problem text={problem} />
    </Shell>
  );
}

const DICE_FACES = ["", "\u2680", "\u2681", "\u2682", "\u2683", "\u2684", "\u2685"];

/** Every throw of the dice, in order, the winning number lit on the last one. */
function DiceThrows({
  throws,
  winnerId,
  nameOf,
}: {
  throws: DiceThrow[];
  winnerId: string;
  nameOf: (id: string) => string;
}) {
  return (
    <div className="mt-4 rounded-2xl border border-edge bg-night-2 p-5">
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The dice</p>
      <ol className="mt-3 space-y-3">
        {throws.map((t, i) => {
          const last = i === throws.length - 1;
          return (
            <li key={i}>
              <p className="text-xs text-mute">{last ? (i === 0 ? "One throw" : `Throw ${i + 1}, and it is settled`) : `Throw ${i + 1}, level, so again`}</p>
              <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                {t.rolls.map((r) => {
                  const won = last && r.playerId === winnerId;
                  return (
                    <li key={r.playerId} className={`flex items-center gap-2 ${won ? "text-gold" : "text-sand"}`}>
                      <span aria-hidden className="text-3xl leading-none">
                        {DICE_FACES[r.roll]}
                      </span>
                      <span className={won ? "font-semibold" : ""}>
                        {nameOf(r.playerId)} {r.roll}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
