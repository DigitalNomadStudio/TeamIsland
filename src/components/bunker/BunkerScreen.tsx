"use client";

/**
 * The bunker: every case in the season, where each is up to, and whatever the
 * person looking can do about it. Back a teammate's ask, take your own back,
 * rule on one if you are on the panel, and read the verdict either way.
 *
 * Everybody in the season sees the same case: the entry, the rule it is said
 * to break, the host's first call, and the verdict. What differs is the
 * buttons. The server works all of that out from the sign-in; this screen
 * never sees a panel vote but the viewer's own.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { BunkerVerdict, CaseRole } from "@/modules/challenge-engine";
import { useUser } from "@/lib/firebase/auth";
import type { BunkerBoard, BunkerCaseView } from "@/lib/firebase/bunker-server";
import { backCase, loadBunker, voteOnCase, withdrawCase } from "@/app/season/[id]/bunker/actions";
import { ChatShell } from "@/components/chat/parts";
import { describeValue } from "@/components/challenge/ChallengePlay";

const ROLE_WORDS: Record<CaseRole, string | null> = {
  raising: "Your team raised this",
  answering: "This is your side's entry",
  panel: "You are on the panel",
  onlooker: null,
};

const CHECK_MARK = { pass: "✓", fail: "✕", pending: "·", "not-applicable": "" } as const;

export function BunkerScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [board, setBoard] = useState<BunkerBoard | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const answer = await loadBunker(await user.getIdToken(), seasonId);
      setBoard(answer);
      setProblem(answer.ok ? null : (answer.message ?? null));
    } catch {
      setProblem("No signal. Try again in a moment.");
    }
  }, [user, seasonId]);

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

  async function act(caseId: string, run: (token: string) => Promise<{ ok: boolean; message?: string }>) {
    if (!user || busy) return;
    setBusy(caseId);
    try {
      const answer = await run(await user.getIdToken());
      setProblem(answer.ok ? null : (answer.message ?? "That did not go through."));
      await load();
    } catch {
      setProblem("No signal. Nothing was done; try again.");
    } finally {
      setBusy(null);
    }
  }

  if (!configured) return <ChatShell step="The bunker" title="No database behind this build">{null}</ChatShell>;
  if (loading || (user && board === null && !problem)) {
    return <ChatShell step="The bunker" title="One moment">{null}</ChatShell>;
  }
  if (!user) {
    return (
      <ChatShell step="The bunker" title="Sign in first">
        <Link href="/seasons" className="text-gold underline">
          My seasons
        </Link>
      </ChatShell>
    );
  }

  const cases = board?.cases ?? [];
  const waitingOnMe = cases.filter((c) => c.canVote && !c.myVote).length + cases.filter((c) => c.canBack).length;

  return (
    <ChatShell step="The bunker" title={waitingOnMe ? `${waitingOnMe} waiting on you` : "The bunker"}>
      {problem ? <p className="mb-4 rounded-xl border border-fire p-3 text-sm text-fire">{problem}</p> : null}

      <section className="rounded-2xl border border-edge bg-night-2 p-5 text-sm text-txt">
        {board?.allowance ? (
          <p>
            Your team has <span className="text-sand">{board.allowance.left}</span> of {board.allowance.total} requests
            left this season. One that is upheld comes back.
          </p>
        ) : null}
        {board?.onPanel ? (
          <p className={board?.allowance ? "mt-2" : ""}>
            You are out, so you are on the panel. When the stamp cannot settle a case, the panel rules by majority, and a
            tie leaves the entry standing.
          </p>
        ) : null}
        {board && !board.panelOpen ? (
          <p className="mt-2 text-mute">
            The panel opens once three people are out. Until then, the host&apos;s check of the stamp is the last word.
          </p>
        ) : null}
        <p className="mt-2 text-mute">
          To send an entry here, open the challenge&apos;s results.{" "}
          <Link href={`/season/${seasonId}/challenges`} className="text-gold underline">
            The challenges
          </Link>
        </p>
      </section>

      {cases.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-edge bg-night-2 p-5 text-mute">Nothing in the bunker.</p>
      ) : (
        <ul className="mt-5 space-y-5">
          {cases.map((c) => (
            <CaseCard
              key={c.id}
              c={c}
              busy={busy === c.id}
              onBack={() => void act(c.id, (t) => backCase(t, seasonId, c.id))}
              onWithdraw={() => void act(c.id, (t) => withdrawCase(t, seasonId, c.id))}
              onVote={(v: BunkerVerdict) => void act(c.id, (t) => voteOnCase(t, seasonId, c.id, v))}
            />
          ))}
        </ul>
      )}
    </ChatShell>
  );
}

function CaseCard({
  c,
  busy,
  onBack,
  onWithdraw,
  onVote,
}: {
  c: BunkerCaseView;
  busy: boolean;
  onBack: () => void;
  onWithdraw: () => void;
  onVote: (v: BunkerVerdict) => void;
}) {
  const settled = c.status === "settled";
  const tone = settled ? (c.verdict === "struck" ? "border-fire" : "border-leaf") : "border-gold";
  const role = ROLE_WORDS[c.role];

  return (
    <li className={`rounded-2xl border bg-night-2 p-5 ${tone}`}>
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
        {c.entry.week ? `${c.entry.week} · ` : ""}
        {c.entry.challengeName}
      </p>
      <h2 className="mt-1 text-2xl text-sand">{c.entry.playerName}&apos;s entry</h2>
      <p className="mt-1 text-sm text-mute">
        Sent to the bunker by {c.raisedBy}
        {c.askedByName ? `, asked by ${c.askedByName}` : ""}.
      </p>
      {role ? (
        <p className="mt-2 inline-block rounded-full border border-edge px-2 py-0.5 text-[0.7rem] text-mute">{role}</p>
      ) : null}

      <div className="mt-4">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The rule</p>
        <p className="mt-1 text-txt">{c.ruleLabel}</p>
        <p className="text-sm text-mute">{c.rule}</p>
        {c.grounds ? <p className="mt-2 border-l-2 border-edge pl-3 text-sm text-txt">“{c.grounds}”</p> : null}
      </div>

      <div className="mt-4">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The entry</p>
        {c.entry.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.entry.photo} alt={`${c.entry.playerName}'s entry, with its stamp`} className="mt-2 w-full rounded-xl border border-edge" />
        ) : null}
        <p className="mt-2 text-sm text-txt">
          Stamped {c.entry.stampDate} at {c.entry.stampTime}.
          {c.entry.town ? ` Where it came from: ${c.entry.town}.` : null}
          {c.entry.status === "struck"
            ? " Struck by the bunker: it does not count."
            : c.entry.score !== null
              ? ` Scored ${describeValue(c.entry.scoring as never, c.entry.score, c.entry.format as never)}.`
              : ""}
        </p>
        {c.entry.twist ? <p className="text-sm text-mute">The twist: {c.entry.twist}</p> : null}
        {c.entry.checks.length > 0 ? (
          <ul className="mt-2 space-y-1">
            {c.entry.checks.map((check) => (
              <li key={check.name} className="flex gap-2 text-xs text-mute">
                <span className="w-3 shrink-0">{CHECK_MARK[check.verdict]}</span>
                <span>{check.note}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {c.hostCall ? (
        <div className="mt-4">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The host&apos;s first call</p>
          {c.firstCallLine ? <p className="mt-1 text-txt italic">{c.firstCallLine}</p> : null}
          <p className="mt-1 text-sm text-txt">{c.hostCall}</p>
        </div>
      ) : null}

      <div className={`mt-4 rounded-xl p-3 ${settled ? (c.verdict === "struck" ? "bg-fire/10" : "bg-leaf/10") : "bg-night"}`}>
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">{settled ? "The verdict" : "Where it is up to"}</p>
        {settled && c.verdictLine ? <p className="mt-1 text-txt italic">{c.verdictLine}</p> : null}
        <p className={`mt-1 ${settled ? "text-sand" : "text-txt"}`}>{c.stage}</p>
      </div>

      {c.canBack ? (
        <button
          type="button"
          disabled={busy}
          onClick={onBack}
          className="mt-4 w-full rounded-full bg-fire py-3 font-semibold text-night disabled:opacity-40"
        >
          {busy ? "Sending it up…" : "Back it"}
        </button>
      ) : null}
      {c.canWithdraw ? (
        <button
          type="button"
          disabled={busy}
          onClick={onWithdraw}
          className="mt-3 w-full rounded-full border border-edge py-3 text-sm text-mute disabled:opacity-40"
        >
          Take it back
        </button>
      ) : null}
      {c.canVote ? (
        <div className="mt-4">
          <p className="text-sm text-txt">
            {c.myVote
              ? `You said it ${c.myVote === "struck" ? "does not count" : "stands"}. You can change that until the panel rules.`
              : "Your ruling. Nobody sees which way you went."}
          </p>
          <div className="mt-2 flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => onVote("stands")}
              className={`flex-1 rounded-full border py-3 text-sm disabled:opacity-40 ${
                c.myVote === "stands" ? "border-leaf bg-leaf/20 text-sand" : "border-edge text-txt"
              }`}
            >
              It stands
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onVote("struck")}
              className={`flex-1 rounded-full border py-3 text-sm disabled:opacity-40 ${
                c.myVote === "struck" ? "border-fire bg-fire/20 text-sand" : "border-edge text-txt"
              }`}
            >
              It does not count
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
