"use client";

/**
 * One challenge in a live season. Before your go, the play screen; after it,
 * or once the deadline has gone, the ladder, with a way to send the other
 * team's entry to the bunker.
 *
 * The rules are the challenge engine's and the server's. This screen shows the
 * ladder it is given and asks; whether a request is allowed, and why not, comes
 * back from the server in words a player can read.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { BUNKER_GROUNDS, getChallenge, ladderFor, type BunkerGround } from "@/modules/challenge-engine";
import { useUser } from "@/lib/firebase/auth";
import {
  enterSeasonChallenge,
  loadChallengeBoard,
  type ChallengeBoard,
  type LadderLine,
} from "@/app/season/[id]/challenges/actions";
import { askAboutEntry } from "@/app/season/[id]/bunker/actions";
import { ChatShell } from "@/components/chat/parts";
import { Face } from "@/components/faces/Face";
import { FarOverseer } from "./far/FarOverseer";
import { FarPhoto } from "./far/FarPhoto";
import { FarReveal } from "./far/FarReveal";
import { useFarPlay } from "./far/useFarPlay";
import { TreasureResult } from "./treasure/TreasureResult";
import { TribeTreasure } from "./treasure/TribeTreasure";
import { kindWords } from "./kindWords";
import { EntryPhoto } from "./EntryPhoto";
import { KindBadge, whoAgainst } from "./KindBadge";
import { useChallengeBeat } from "./useChallengeBeat";
import { WinnerFuss } from "./WinnerFuss";
import { ChallengePlay, describeValue, type SurfaceResult } from "./ChallengePlay";

/** Refusals worth saying once at the top, rather than against every line. */
const TEAM_WIDE = ["none-left", "too-late", "raiser-not-in-play"];

/** Still going after your first go, so the play screen stays until it closes. */
const STAYS_OPEN: string[] = ["far-photo", "treasure-dig"];

export function SeasonChallengeScreen({ seasonId, instanceId }: { seasonId: string; instanceId: string }) {
  const { user, loading, configured } = useUser();
  const [board, setBoard] = useState<ChallengeBoard | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** They've been through the reveal, so who won isn't a secret any more. */
  const [revealed, setRevealed] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const answer = await loadChallengeBoard(await user.getIdToken(), seasonId, instanceId);
      setBoard(answer);
      setProblem(answer.ok ? null : (answer.message ?? null));
    } catch {
      setProblem("No signal. Try again in a moment.");
    }
  }, [user, seasonId, instanceId]);

  // Fetch on open. State is set from the server's answer, never synchronously here.
  useEffect(() => {
    let stopped = false;
    void (async () => {
      if (!stopped) await load();
    })();
    return () => {
      stopped = true;
    };
  }, [load]);

  const far = useFarPlay({ user, seasonId, instanceId, board, setBoard, reload: load });

  const canPlay =
    !!board?.instance &&
    !!user &&
    !board.pastDeadline &&
    ladderFor(board.instance, user.uid) !== null &&
    (board.group ? board.group.todo !== null : !board.mine || STAYS_OPEN.includes(getChallenge(board.instance.challengeId)?.format ?? ""));
  useChallengeBeat({
    user,
    seasonId,
    instanceId,
    on: board?.ok === true && !board.pastDeadline,
    playing: canPlay,
    shownIn: board?.field?.done.length ?? 0,
    inPartOne: board?.group?.stage === "one",
    reload: load,
  });

  if (!configured) return <ChatShell step="Challenge" title="No database behind this build">{null}</ChatShell>;
  if (loading || (user && board === null && !problem)) {
    return <ChatShell step="Challenge" title="One moment">{null}</ChatShell>;
  }
  if (!user || !board?.ok || !board.instance) {
    return (
      <ChatShell step="Challenge" title="Not open">
        <p className="text-mute">{problem ?? "Sign in to see this challenge."}</p>
        <BackLink seasonId={seasonId} />
      </ChatShell>
    );
  }

  const instance = board.instance;
  const challenge = getChallenge(instance.challengeId);
  if (!challenge) return null;
  const step = `${board.week ?? ""} · ${kindWords(instance.kind, instance.scope === "per-tribe")}`;
  // Faraway Friends stays open after a photo lands, because a longer one can still beat it.
  const farPhoto = challenge.format === "far-photo";
  const who = whoAgainst(instance.kind, instance.scope === "per-tribe" && board.exile !== true);
  const badge = <KindBadge who={who} />;
  const overseer = farPhoto && challenge.audience === "juniors" ? <FarOverseer seasonId={seasonId} instanceId={instanceId} /> : null;
  const group = board.group;
  const duel = instance.kind === "return-duel";
  // Nothing on Exile Island's ladder goes to the bunker, so nothing here says it does.
  const exile = board.exile === true;

  if (canPlay) {
    async function submit(result: SurfaceResult & { twistMet: boolean }): Promise<string | null> {
      if (!user) return "Sign in again.";
      const now = new Date();
      const answer = await enterSeasonChallenge(await user.getIdToken(), seasonId, instanceId, {
        ...result,
        // The phone's own date and time, for the stamp the player is shown.
        localDate: now.toLocaleDateString("en-CA"),
        localTime: now.toTimeString().slice(0, 5),
      });
      if (!answer.ok) return answer.message ?? "That did not go in.";
      await load();
      return null;
    }
    return (
      <>
        <ChallengePlay
          key={group?.todo ?? "go"}
          challenge={challenge}
          live={{ instance, step, playerName: board.playerName ?? "You", playerId: user.uid, onSubmit: submit, far, group, playingFor: board.playingFor, who,
            begun: challenge.format === "treasure-dig" && !!board.mine,
            map: <TribeTreasure user={user} seasonId={seasonId} instanceId={instanceId} onClosed={load} />,
          }}
        />
        {overseer}
      </>
    );
  }

  if (board.reveal && !revealed) {
    return (
      <ChatShell step={step} badge={badge} title={challenge.name}>
        <FarReveal
          reveal={board.reveal}
          picture={(line) => (
            <FarPhoto
              state={line.photo}
              alt={`The photo that came back for ${line.mine ? "you" : line.playerName}`}
              load={() => far.load(line.entryId)}
              onTakeDown={line.canTakeDown ? () => far.remove(line.entryId) : undefined}
            />
          )}
          doneLabel="What happens now"
          onDone={() => {
            setRevealed(true);
            window.scrollTo(0, 0);
          }}
        />
        {overseer}
      </ChatShell>
    );
  }

  const ladder = board.ladder ?? [];
  const teamWide = ladder.map((l) => l.ask).find((a) => a && !a.ok && TEAM_WIDE.includes(a.reason ?? ""));

  return (
    <ChatShell step={step} badge={badge} title={challenge.name}>
      {board.treasure ? <TreasureResult result={board.treasure} /> : null}

      {board.mine && !board.treasure ? (
        <div className="rounded-2xl border border-leaf/50 bg-leaf/10 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-leaf uppercase">Your entry is in</p>
          <p className="mt-2 text-txt">
            Stamped {board.mine.stamp.date} at {board.mine.stamp.time}.
            {board.mine.status === "struck" ? " The bunker struck it, so it does not count." : ""}
          </p>
          {board.mine.word ? <p className="mt-3 font-display text-4xl text-sand">{board.mine.word}</p> : null}
          {!board.pastDeadline && challenge.format === "photo-brief" ? (
            <EntryPhoto user={user} seasonId={seasonId} entryId={board.mine.id} alt="The photo you sent in" />
          ) : null}
          {!board.pastDeadline && group?.stage === "one" && instance.partTwoAt ? (
            <p className="mt-2 text-sm text-mute">
              Part two opens halfway to the deadline. Come back here then: there is more to do.
            </p>
          ) : null}
          {!board.pastDeadline ? (
            <p className="mt-2 text-sm text-mute">
              {duel
                ? "Who is going back comes out after council."
                : `Every result is read out at once when the deadline passes.${exile ? "" : " That is when an entry can go to the bunker."}`}
            </p>
          ) : null}
        </div>
      ) : board.treasure ? null : (
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
          {board.pastDeadline ? "This one has closed." : "You were not in the season when this one dropped."}
        </p>
      )}

      {!board.pastDeadline && board.field && !duel ? (
        <section className="mt-5 rounded-2xl border border-gold/50 bg-night-2 p-5" aria-live="polite">
          <h2 className="text-2xl text-gold">
            {board.field.waiting.length > 0 ? "Waiting for everybody else" : "Everybody is in"}
          </h2>
          <p className="mt-1 text-sm text-mute">
            {board.field.waiting.length > 0
              ? `${board.field.done.length} of ${board.field.done.length + board.field.waiting.length} are in. This moves to the results by itself.`
              : "This moves to the results by itself when it closes."}
          </p>
          {board.field.waiting.length > 0 ? (
            <p className="mt-3 text-txt">
              <span className="text-mute">Still to go: </span>
              {board.field.waiting.join(", ")}
            </p>
          ) : null}
        </section>
      ) : null}

      {board.won ? <WinnerFuss won={board.won} /> : null}
      {board.puzzle ? (
        <Link
          href={`/season/${seasonId}/idol`}
          className="mt-4 block rounded-full bg-fire py-4 text-center font-semibold text-night"
        >
          Open the secret puzzle
        </Link>
      ) : null}

      {board.news && !(board.inside && board.won) ? (
        <section className="mt-5 rounded-2xl border border-gold bg-gold/10 p-5">
          <h2 className="text-2xl text-gold">{board.news.headline}</h2>
          <p className="mt-2 text-txt">{board.news.body}</p>
        </section>
      ) : null}

      {board.groupReveal ? (
        <section className="mt-5 rounded-2xl border border-gold/50 bg-gold/10 p-5">
          <h2 className="text-xl text-gold">{board.groupReveal.heading}</h2>
          <ul className="mt-3 space-y-2">
            {board.groupReveal.lines.map((line, i) => (
              <li key={i} className={`rounded-lg px-3 py-2 text-sm ${line.mine ? "bg-gold/15 text-sand" : "text-txt"}`}>
                <span className="block break-words">{line.text}</span>
                {line.who ? <span className="text-xs text-mute">{line.who}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {ladder.length > 0 ? (
        <section className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
            {duel ? "The duel" : exile ? "Exile Island's ladder" : board.inside ? `Inside ${board.inside.tribe}` : board.treasure ? "Who dug up what" : "The ladder"}
          </p>
          {board.photos ? (
            <p className="mt-3 flex items-center gap-3 text-txt">
              <span aria-hidden className="size-8 shrink-0 rounded-lg border border-edge" style={{ backgroundColor: board.photos.swatch }} />
              <span>
                The colour was <strong className="text-sand">{board.photos.colour}</strong>
                {instance.twist ? `. ${instance.twist}` : "."}
              </span>
            </p>
          ) : null}
          {board.otherBest ? (
            <p className="mt-2 text-sm text-mute">
              Best {exile ? "in the main game" : "on Exile Island"}: {board.otherBest.playerName},{" "}
              {describeValue(challenge.scoring, board.otherBest.value, challenge.format)}.
            </p>
          ) : null}
          {board.allowance && !exile && board.grounds?.length ? (
            <p className="mt-2 text-sm text-mute">
              Your team has {board.allowance.left} of {board.allowance.total} bunker requests left this season.
              One that is upheld comes back.
            </p>
          ) : null}
          {teamWide?.message && !exile ? <p className="mt-2 text-sm text-fire">{teamWide.message}</p> : null}
          <ol className="mt-3 space-y-2">
            {ladder.map((line) => (
              <LadderRow
                key={`${line.rank}-${line.playerName}`}
                line={line}
                scoring={challenge.scoring}
                format={challenge.format}
                grounds={board.grounds ?? []}
                photoFor={board.photos ? user : undefined}
                seasonId={seasonId}
                onAsked={load}
              />
            ))}
          </ol>
        </section>
      ) : null}

      {board.reveal ? (
        <button
          type="button"
          onClick={() => {
            setRevealed(false);
            window.scrollTo(0, 0);
          }}
          className="mt-5 w-full rounded-full border border-edge py-3 text-txt"
        >
          See the photos again
        </button>
      ) : null}
      {overseer}

      <BackLink seasonId={seasonId} exile={exile} />
    </ChatShell>
  );
}

function LadderRow({
  line,
  scoring,
  format,
  grounds,
  photoFor,
  seasonId,
  onAsked,
}: {
  line: LadderLine;
  grounds: BunkerGround[];
  /** Show the photo under the name, signed in as this person. */
  photoFor?: User;
  scoring: Parameters<typeof describeValue>[0];
  format: Parameters<typeof describeValue>[2];
  seasonId: string;
  onAsked: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const value =
    line.state === "scored"
      ? describeValue(scoring, line.value, format, line.tookMs)
      : line.state === "voided"
        ? "struck"
        : "no entry";

  return (
    <li className={`rounded-lg px-3 py-2 text-sm ${line.mine ? "bg-gold/15 text-sand" : "text-txt"}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-3">
          <span className="w-5 shrink-0 text-mute tabular-nums">{line.rank}</span>
          <Face id={line.playerId} name={line.playerName} size="sm" />
          <span className="min-w-0 break-words">{line.mine ? "You" : line.playerName}</span>
          {line.word ? <strong className="tracking-wide text-sand">{line.word}</strong> : null}
        </span>
        <span className="flex items-center gap-3">
          <span className="text-mute tabular-nums">{value}</span>
        </span>
      </div>
      {photoFor && line.entryId ? (
        <EntryPhoto user={photoFor} seasonId={seasonId} entryId={line.entryId} alt={`${line.mine ? "Your" : `${line.playerName}'s`} photo`} />
      ) : null}
      {line.ask?.ok && !asking ? (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="mt-2 rounded-full border border-fire px-4 py-1.5 text-xs text-fire"
        >
          {format === "word-grid" ? "Dispute this word" : "Send to the bunker"}
        </button>
      ) : null}
      {asking && line.entryId ? (
        <AskForm
          seasonId={seasonId}
          entryId={line.entryId}
          playerName={line.playerName}
          word={line.word}
          grounds={grounds}
          onCancel={() => setAsking(false)}
          onAsked={onAsked}
        />
      ) : null}
    </li>
  );
}

function AskForm({
  seasonId,
  entryId,
  playerName,
  word,
  grounds,
  onCancel,
  onAsked,
}: {
  word?: string;
  grounds: BunkerGround[];
  seasonId: string;
  entryId: string;
  playerName: string;
  onCancel: () => void;
  onAsked: () => Promise<void>;
}) {
  const { user } = useUser();
  const [ground, setGround] = useState<BunkerGround | null>(grounds.length === 1 ? grounds[0] : null);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ ok: boolean; message: string } | null>(null);

  async function send() {
    if (!user || !ground || busy) return;
    setBusy(true);
    try {
      const got = await askAboutEntry(await user.getIdToken(), seasonId, entryId, ground, words);
      setAnswer(
        got.ok
          ? { ok: true, message: "Asked. It goes up once somebody else on your team backs it." }
          : { ok: false, message: got.message ?? "That did not go up." },
      );
      if (got.ok) await onAsked();
    } catch {
      setAnswer({ ok: false, message: "No signal. Nothing was sent; try again." });
    } finally {
      setBusy(false);
    }
  }

  if (answer?.ok) {
    return (
      <div className="mt-3 rounded-xl border border-leaf p-3 text-sm text-sand">
        {answer.message}{" "}
        <Link href={`/season/${seasonId}/bunker`} className="text-gold underline">
          The bunker
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-edge bg-night p-4">
      <p className="text-lg text-sand">
        {word ? `Do you dispute ${word}? If so, send it to the bunker.` : `Send ${playerName}'s entry to the bunker`}
      </p>
      <p className="mt-1 text-xs text-mute">{grounds.length === 1 ? BUNKER_GROUNDS[grounds[0]].rule : "What's wrong with it?"}</p>
      <ul className={grounds.length === 1 ? "hidden" : "mt-3 space-y-2"}>
        {grounds.map((g) => (
          <li key={g}>
            <label className="flex items-start gap-3 text-sm text-txt">
              <input
                type="radio"
                name={`ground-${entryId}`}
                checked={ground === g}
                onChange={() => setGround(g)}
                className="mt-1 accent-[var(--color-fire)]"
              />
              <span>
                {BUNKER_GROUNDS[g].label}
                <span className="block text-xs text-mute">{BUNKER_GROUNDS[g].rule}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <label className="mt-3 block text-xs text-mute">
        In your own words, if it helps
        <textarea
          value={words}
          onChange={(e) => setWords(e.target.value)}
          maxLength={280}
          rows={2}
          className="mt-1 w-full rounded-lg border border-edge bg-night-2 p-2 text-sm text-txt"
        />
      </label>
      {answer && !answer.ok ? <p className="mt-2 text-sm text-fire">{answer.message}</p> : null}
      <div className="mt-3 flex gap-3">
        <button
          type="button"
          disabled={!ground || busy}
          onClick={() => void send()}
          className="flex-1 rounded-full bg-fire py-2 text-sm font-semibold text-night disabled:opacity-40"
        >
          {busy ? "Asking…" : "Ask my team"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border border-edge px-4 py-2 text-sm text-mute">
          Not now
        </button>
      </div>
      <p className="mt-2 text-xs text-mute">
        It is never one player&apos;s call. Somebody else on your team has to back it before the host looks at it.
      </p>
    </div>
  );
}

function BackLink({ seasonId, exile }: { seasonId: string; exile?: boolean }) {
  return (
    <p className="mt-6 flex gap-5 text-sm">
      <Link href={`/season/${seasonId}/challenges`} className="text-gold underline">
        All challenges
      </Link>
      <Link href={`/season/${seasonId}/${exile ? "exile" : "bunker"}`} className="text-gold underline">
        {exile ? "Exile Island" : "The bunker"}
      </Link>
    </p>
  );
}
