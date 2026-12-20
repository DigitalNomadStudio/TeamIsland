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
import { BUNKER_GROUNDS, captionScene, getChallenge, ladderFor, type BunkerGround } from "@/modules/challenge-engine";
import { useUser } from "@/lib/firebase/auth";
import {
  enterSeasonChallenge,
  loadChallengeBoard,
  rankSeasonCaptions,
  type ChallengeBoard,
  type LadderLine,
} from "@/app/season/[id]/challenges/actions";
import { askAboutEntry } from "@/app/season/[id]/bunker/actions";
import { ChatShell } from "@/components/chat/parts";
import { ChallengePlay, describeValue, shortOf, type Handed } from "./ChallengePlay";
import { RevealPanel } from "./RevealPanel";
import { RankCaptions } from "./surfaces/BestCaption";

const KIND_WORDS = {
  immunity: "Immunity",
  "quick-fire": "Quick-fire",
  exile: "Exile Island",
  "return-duel": "Return duel",
} as const;

/** Refusals worth saying once at the top, rather than against every line. */
const TEAM_WIDE = ["none-left", "too-late", "raiser-not-in-play"];

export function SeasonChallengeScreen({ seasonId, instanceId }: { seasonId: string; instanceId: string }) {
  const { user, loading, configured } = useUser();
  const [board, setBoard] = useState<ChallengeBoard | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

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
  const step = `${board.week ?? ""} · ${KIND_WORDS[instance.kind]}`;
  const inField = ladderFor(instance, user.uid) !== null;
  // Captions shut halfway, and the rest of the window is for ranking them.
  const captionsShut = board.captions !== undefined && board.captions.stage !== "writing";
  const canPlay = !board.mine && !board.pastDeadline && !captionsShut && inField;
  const duel = instance.kind === "return-duel";
  // Nothing on Exile Island's ladder goes to the bunker, so nothing here says it does.
  const exile = board.exile === true;

  if (canPlay) {
    async function submit(handed: Handed & { twistMet: boolean }): Promise<string | null> {
      if (!user) return "Sign in again.";
      const now = new Date();
      const answer = await enterSeasonChallenge(await user.getIdToken(), seasonId, instanceId, {
        ...handed,
        // The phone's own date and time, for the stamp the player is shown.
        localDate: now.toLocaleDateString("en-CA"),
        localTime: now.toTimeString().slice(0, 5),
      });
      if (!answer.ok) return answer.message ?? "That did not go in.";
      await load();
      return null;
    }
    return (
      <ChallengePlay
        challenge={challenge}
        live={{
          instance,
          step,
          playerName: board.playerName ?? "You",
          me: user.uid,
          players: board.players ?? [],
          onSubmit: submit,
        }}
      />
    );
  }

  const toRank = board.captions?.toRank ?? [];
  if (toRank.length > 0) {
    return (
      <ChatShell step={step} title={challenge.name}>
        <RankLive seasonId={seasonId} instanceId={instanceId} seed={instance.seed ?? instance.id} captions={toRank} onDone={load} />
        <BackLink seasonId={seasonId} exile={exile} />
      </ChatShell>
    );
  }

  const ladder = board.ladder ?? [];
  const teamWide = ladder.map((l) => l.ask).find((a) => a && !a.ok && TEAM_WIDE.includes(a.reason ?? ""));

  return (
    <ChatShell step={step} title={challenge.name}>
      {board.mine ? (
        <div className="rounded-2xl border border-leaf/50 bg-leaf/10 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-leaf uppercase">Your entry is in</p>
          <p className="mt-2 text-txt">
            Stamped {board.mine.stamp.date} at {board.mine.stamp.time}.
            {board.mine.status === "struck" ? " The bunker struck it, so it does not count." : ""}
          </p>
          {board.captions?.stage === "writing" ? (
            <p className="mt-2 text-sm text-txt">
              That is half of it. Come back once captions have shut, and put everybody else&apos;s in order.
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
      ) : (
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
          {board.pastDeadline
            ? "This one has closed."
            : captionsShut && inField
              ? "Captions have shut, so this one has gone without you."
              : "You were not in the season when this one dropped."}
        </p>
      )}

      {ladder.length > 0 ? (
        <section className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
            {duel ? "The duel" : exile ? "Exile Island's ladder" : "The ladder"}
          </p>
          {board.otherBest ? (
            <p className="mt-2 text-sm text-mute">
              Best {exile ? "in the main game" : "on Exile Island"}: {board.otherBest.playerName},{" "}
              {describeValue(challenge.scoring, board.otherBest.value)}.
            </p>
          ) : null}
          {board.allowance && !exile ? (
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
                short={line.partial && line.state === "scored" ? shortOf(challenge.format) : null}
                seasonId={seasonId}
                onAsked={load}
              />
            ))}
          </ol>
        </section>
      ) : null}

      {board.reveal ? <RevealPanel reveal={board.reveal} /> : null}

      <BackLink seasonId={seasonId} exile={exile} />
    </ChatShell>
  );
}

/** The second half of Best Caption, once captions have shut. */
function RankLive({
  seasonId,
  instanceId,
  seed,
  captions,
  onDone,
}: {
  seasonId: string;
  instanceId: string;
  seed: string;
  captions: { id: string; text: string }[];
  onDone: () => Promise<void>;
}) {
  const { user } = useUser();
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  async function send(ranking: string[]) {
    if (!user || sending) return;
    setSending(true);
    setRefused(null);
    try {
      const answer = await rankSeasonCaptions(await user.getIdToken(), seasonId, instanceId, ranking);
      if (answer.ok) await onDone();
      else setRefused(answer.message ?? "That did not go in.");
    } catch {
      setRefused("No signal. Your order has not been sent. Try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  return (
    <RankCaptions
      scene={captionScene(seed)}
      captions={captions}
      sending={sending}
      refused={refused}
      onDone={(ranking) => void send(ranking)}
    />
  );
}

function LadderRow({
  line,
  scoring,
  short,
  seasonId,
  onAsked,
}: {
  line: LadderLine;
  scoring: Parameters<typeof describeValue>[0];
  /** Why it is below everybody who finished. */
  short: string | null;
  seasonId: string;
  onAsked: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const value =
    line.state === "scored"
      ? describeValue(scoring, line.value)
      : line.state === "voided"
        ? "struck"
        : "no entry";

  return (
    <li className={`rounded-lg px-3 py-2 text-sm ${line.mine ? "bg-gold/15 text-sand" : "text-txt"}`}>
      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="mr-3 text-mute tabular-nums">{line.rank}</span>
          {line.mine ? "You" : line.playerName}
          {short ? <span className="ml-2 text-xs text-mute">{short}</span> : null}
        </span>
        <span className="flex items-center gap-3">
          <span className="text-mute tabular-nums">{value}</span>
          {line.ask?.ok && !asking ? (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="rounded-full border border-fire px-3 py-1 text-xs text-fire"
            >
              Bunker
            </button>
          ) : null}
        </span>
      </div>
      {asking && line.entryId ? (
        <AskForm
          seasonId={seasonId}
          entryId={line.entryId}
          playerName={line.playerName}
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
  onCancel,
  onAsked,
}: {
  seasonId: string;
  entryId: string;
  playerName: string;
  onCancel: () => void;
  onAsked: () => Promise<void>;
}) {
  const { user } = useUser();
  const [ground, setGround] = useState<BunkerGround | null>(null);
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
      <p className="text-sand">Send {playerName}&apos;s entry to the bunker</p>
      <p className="mt-1 text-xs text-mute">Which rule does it break?</p>
      <ul className="mt-3 space-y-2">
        {(Object.keys(BUNKER_GROUNDS) as BunkerGround[]).map((g) => (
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
