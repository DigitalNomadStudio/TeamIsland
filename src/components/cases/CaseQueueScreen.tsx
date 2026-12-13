"use client";

/**
 * The chat-safety case queue: one case at a time, four buttons, done in under
 * a minute (the PRD's bar for it).
 *
 * Whoever the safety rules routed a case to sees it here: the organiser in a
 * season where they read the chats, the TeamIsland team where nobody may. The
 * server decides that from the sign-in, and carries out whatever button is
 * pressed. This screen only shows the case and asks.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import { OUTCOME_LABELS, needsCheckIn, type CaseOutcome } from "@/modules/admin";
import type { RoomKind } from "@/modules/messaging";
import { useUser } from "@/lib/firebase/auth";
import type { CaseView } from "@/lib/firebase/chats-server";
import { decide, listCases } from "@/app/season/[id]/cases/actions";
import { ChatShell } from "@/components/chat/parts";

const TIER_WORDS = {
  hold: { label: "Held", tone: "border-fire text-fire" },
  review: { label: "To review", tone: "border-gold text-gold" },
  note: { label: "Note", tone: "border-edge text-mute" },
} as const;

/** Where it was said, for somebody who is not in the room. */
const ROOM_WORDS: Record<RoomKind, string> = {
  tribe: "Tribe chat",
  private: "Private chat",
  alliance: "Alliance group",
  exile: "Exile Island chat",
  "exile-tribe": "Exile tribe chat",
  jury: "Jury room",
  "bunker-case": "The bunker",
  "host-channel": "Host channel",
  "host-direct": "From the host",
  "organiser-player": "With whoever runs the season",
  "back-room": "The back room",
  support: "With the TeamIsland team",
};

function whereSaid(c: CaseView): string {
  return ROOM_WORDS[c.roomKind] ?? "A chat";
}

function timeOf(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

export function CaseQueueScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [cases, setCases] = useState<CaseView[] | null>(null);
  const [reviewer, setReviewer] = useState(true);
  const [routedAway, setRoutedAway] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const answer = await listCases(await user.getIdToken(), seasonId);
      setReviewer(answer.reviewer);
      // An organiser in a season where nobody reads the chats is sent nothing, on purpose.
      setRoutedAway(answer.ok && !answer.platform && answer.oversight === "nobody");
      setCases(answer.cases);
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

  async function act(c: CaseView, outcome: CaseOutcome) {
    if (!user || busy) return;
    setBusy(c.id);
    setConfirming(null);
    try {
      const answer = await decide(await user.getIdToken(), seasonId, c.id, outcome);
      setDone(answer.ok ? `${c.authorName}: ${answer.message}` : null);
      setProblem(answer.ok ? null : answer.message);
      await load();
    } catch {
      setProblem("No signal. Nothing was done; try again.");
    } finally {
      setBusy(null);
    }
  }

  if (!configured) return <ChatShell step="Chat safety" title="No database behind this build">{null}</ChatShell>;
  if (loading || (user && cases === null && !problem)) {
    return <ChatShell step="Chat safety" title="One moment">{null}</ChatShell>;
  }
  if (!user || !reviewer) {
    return (
      <ChatShell step="Chat safety" title="Not yours to see">
        <p className="text-mute">
          This is for whoever looks after chat safety in this season. Sign in with that account.
        </p>
        <p className="mt-4">
          <Link href="/seasons" className="text-gold underline">
            My seasons
          </Link>
        </p>
      </ChatShell>
    );
  }

  const list = cases ?? [];
  return (
    <ChatShell step="Chat safety" title={list.length ? `${list.length} to look at` : "All clear"}>
      {done ? <p className="mb-4 rounded-xl border border-leaf bg-night-2 p-3 text-sm text-sand">{done}</p> : null}
      {problem ? <p className="mb-4 text-sm text-fire">{problem}</p> : null}
      {list.length === 0 ? (
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
          {routedAway
            ? "Nobody who runs this season reads the chats, so a message that is held or reported goes to the TeamIsland team instead of here."
            : "Nothing waiting. Every message that was held or reported has been dealt with."}
        </p>
      ) : null}
      <ul className="space-y-4">
        {list.map((c) => {
          const tier = TIER_WORDS[c.tier];
          const reports = c.reports.length;
          return (
            <li key={c.id} className="rounded-2xl border border-edge bg-night-2 p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`rounded-full border px-2 py-0.5 font-semibold ${tier.tone}`}>{tier.label}</span>
                {c.sources.includes("word-list") ? (
                  <span className="rounded-full border border-edge px-2 py-0.5 text-mute">Safety list</span>
                ) : null}
                {reports ? (
                  <span className="rounded-full border border-edge px-2 py-0.5 text-mute">
                    Reported {reports === 1 ? "once" : `${reports} times`}
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-sm text-mute">
                <strong className="text-sand">{c.authorName}</strong> · {whereSaid(c)} · {timeOf(c.sentAt)}
              </p>
              {c.notesAgainstAuthor > 0 ? (
                <p className="text-xs text-mute">
                  {c.notesAgainstAuthor} {c.notesAgainstAuthor === 1 ? "note" : "notes"} against them this season
                </p>
              ) : null}
              <blockquote className="mt-3 rounded-xl border-l-4 border-gold bg-night px-4 py-3 text-lg leading-snug whitespace-pre-wrap text-txt">
                {c.body}
              </blockquote>
              <p className="mt-2 text-xs text-mute">
                {c.held ? "Nobody else has seen it: it is out of the room until you decide. " : "It is in the room now. "}
                {c.reason}
              </p>
              {needsCheckIn(c) ? (
                <p className="mt-2 rounded-lg border border-fire p-2 text-sm text-fire">
                  Somebody may need checking on: whoever this was aimed at.
                </p>
              ) : null}

              {confirming === c.id ? (
                <div className="mt-4 rounded-xl border border-fire p-3">
                  <p className="text-sm text-txt">
                    Evacuate {c.authorName}? They leave the island with no Exile place and no jury seat. This cannot be
                    undone.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => act(c, "evacuated")}
                      className="rounded-lg bg-fire px-4 py-2 font-semibold text-night"
                    >
                      Evacuate
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(null)}
                      className="rounded-lg border border-edge px-4 py-2 text-sand"
                    >
                      Back
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {(["warned", "removed"] as const).map((o) => (
                    <button
                      key={o}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => act(c, o)}
                      className="rounded-xl border border-gold px-3 py-3 font-display text-lg text-gold disabled:opacity-50"
                    >
                      {OUTCOME_LABELS[o].button}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => setConfirming(c.id)}
                    className="rounded-xl border border-fire px-3 py-3 font-display text-lg text-fire disabled:opacity-50"
                  >
                    {OUTCOME_LABELS.evacuated.button}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => act(c, "no-action")}
                    className="rounded-xl border border-edge px-3 py-3 font-display text-lg text-sand disabled:opacity-50"
                  >
                    {OUTCOME_LABELS["no-action"].button}
                  </button>
                </div>
              )}
              <p className="mt-2 text-[0.7rem] leading-snug text-mute">
                Warn: a private word, the message stays. Remove: the message comes down and they are told privately.
                Nothing wrong: closed{c.held ? ", and the message is sent after all" : ""}.
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-8">
        <Link href="/seasons" className="text-gold underline">
          My seasons
        </Link>
      </p>
    </ChatShell>
  );
}
