"use client";

import { useMemo, useState } from "react";
import {
  ballotsForRound,
  castBallot,
  checkBallot,
  closeCouncil,
  openRevote,
  revealSteps,
  settleCouncil,
  type Council,
  type CouncilOutcome,
} from "@/modules/voting";
import { DEFAULT_HOST, hostLines } from "@/modules/host";
import { COUNCIL_AT, ME, PLAYERS, castOtherBallots, openDemoCouncil, playerName } from "./demo";
import { Face } from "@/components/faces/Face";
import { CountList, FlameTally, HostLine, Note, OutTorch, Shell, VoteCard } from "./parts";

type Stage = "vote" | "reveal" | "count" | "out";

/**
 * One tribal council on one phone: cast a secret vote, watch the votes read one
 * at a time, see whose torch goes out.
 *
 * Every rule is the voting module's. This screen asks `checkBallot` which names
 * can be tapped, hands the tap to `castBallot`, walks `revealSteps` in order and
 * reads the result from `settleCouncil`. It never counts anything itself, which
 * is what keeps the count from being peeked at before the reveal.
 */
export function CouncilPlay() {
  const host = DEFAULT_HOST;
  const [seed, setSeed] = useState(1);
  const [council, setCouncil] = useState<Council>(openDemoCouncil);
  const [stage, setStage] = useState<Stage>("vote");
  const [picked, setPicked] = useState<string | null>(null);
  const [read, setRead] = useState(0);
  const [outcome, setOutcome] = useState<CouncilOutcome | null>(null);
  const [changing, setChanging] = useState(false);

  const reputations = PLAYERS.map((p) => ({ id: p.id, reputation: p.reputation }));
  const steps = useMemo(
    () => (stage === "reveal" ? revealSteps(council, seed * 31 + council.revoteRound) : []),
    [stage, council, seed],
  );
  const myBallot = ballotsForRound(council).find((b) => b.voterId === ME);
  const isRevote = council.status === "revote";
  const sittingOut = isRevote && (council.revoteCandidateIds ?? []).includes(ME);

  function vote() {
    if (!picked) return;
    const { council: next, check } = castBallot(council, ME, picked, COUNCIL_AT);
    if (check.ok) {
      setCouncil(next);
      setChanging(false);
    }
  }

  /** In a real season the clock closes council. Here the player skips ahead. */
  function closeVoting() {
    setCouncil(castOtherBallots(council, seed));
    setRead(0);
    setStage("reveal");
  }

  function finishReveal() {
    const result = settleCouncil(council, { players: reputations, seed });
    setOutcome(result);
    setStage("count");
  }

  function startRevote() {
    if (!outcome) return;
    setCouncil(openRevote(council, outcome));
    setPicked(null);
    setOutcome(null);
    setStage("vote");
  }

  function torchOut() {
    setCouncil(closeCouncil(council));
    setStage("out");
  }

  function again() {
    setSeed(seed + 1);
    setCouncil(openDemoCouncil());
    setPicked(null);
    setRead(0);
    setOutcome(null);
    setChanging(false);
    setStage("vote");
  }

  // ---------- Casting the vote ----------
  if (stage === "vote") {
    const names = isRevote ? (council.revoteCandidateIds ?? []) : council.candidateIds;
    return (
      <Shell step={isRevote ? "Week 3 · The revote" : "Week 3 · Tribal council"} title={isRevote ? "Vote again" : "Tribal council"}>
        {isRevote ? (
          <Note>The count is level. Everybody not tied votes again, and only the tied can be named.</Note>
        ) : (
          <HostLine name={host.name}>{hostLines(host, "council-open")[0]}</HostLine>
        )}

        {sittingOut ? (
          <div className="mt-6 rounded-2xl border border-edge bg-night-2 p-5">
            <p className="text-lg text-txt">The vote is tied on you.</p>
            <p className="mt-2 text-mute">This round is for everybody else. Sit tight.</p>
            <button type="button" onClick={closeVoting} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
              Read the revote
            </button>
          </div>
        ) : myBallot && !changing ? (
          <div className="mt-6 rounded-2xl border border-gold/40 bg-gold/10 p-5">
            <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Your vote is in</p>
            <p className="mt-2 text-2xl text-sand">{playerName(myBallot.candidateId)}</p>
            <p className="mt-2 text-sm text-mute">
              Nobody can see it, the organiser included. You can change it until council closes.
            </p>
            <div className="mt-5 grid gap-3">
              <button type="button" onClick={closeVoting} className="w-full rounded-full bg-fire py-4 font-semibold text-night">
                Close council and read the votes
              </button>
              <button
                type="button"
                onClick={() => {
                  setPicked(myBallot.candidateId);
                  setChanging(true);
                }}
                className="w-full rounded-full border border-edge py-3 text-sand hover:border-gold"
              >
                Change my vote
              </button>
            </div>
            <p className="mt-4 text-center text-xs text-mute">
              In a season, council closes on its own at the set time. Here you skip ahead.
            </p>
          </div>
        ) : (
          <>
            <p className="mt-6 text-sm text-mute">Tap the player you want to vote out.</p>
            <ul className="mt-3 grid grid-cols-2 gap-3">
              {names.map((id) => {
                const check = checkBallot(council, ME, id);
                const immune = council.immuneIds.includes(id);
                const selected = picked === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      disabled={!check.ok}
                      onClick={() => setPicked(id)}
                      aria-pressed={selected}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                        selected ? "border-fire bg-fire/15" : "border-edge bg-night-2 hover:border-mute"
                      } ${check.ok ? "cursor-pointer" : "cursor-not-allowed opacity-45"}`}
                    >
                      <Face id={id} name={playerName(id)} />
                      <span className="min-w-0">
                        <span className="block font-semibold text-sand">{playerName(id)}</span>
                        <span className="block text-[11px] tracking-wide text-mute uppercase">
                          {id === ME ? "That's you" : immune ? "Immunity" : selected ? "Your pick" : " "}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              disabled={!picked}
              onClick={vote}
              className="mt-6 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-40"
            >
              {picked ? `Vote for ${playerName(picked)}` : "Pick a name"}
            </button>
            <p className="mt-4 text-center text-sm text-mute">Your vote is secret until the votes are read.</p>
          </>
        )}
      </Shell>
    );
  }

  // ---------- The votes, one at a time ----------
  if (stage === "reveal") {
    const current = read > 0 ? steps[read - 1] : null;
    const settledAt = steps.findIndex((s) => s.decisive);
    const lines = hostLines(host, "vote-reveal");
    const done = read >= steps.length;
    return (
      <Shell step={isRevote ? "Week 3 · The revote" : "Week 3 · Tribal council"} title="The votes">
        {read === 0 ? (
          <Note>Voting is closed. The votes are read one at a time, in a random order.</Note>
        ) : (
          <HostLine name={host.name}>{lines[Math.min(read - 1, lines.length - 1)]}</HostLine>
        )}

        <div className="mt-6 flex min-h-[170px] flex-col items-center justify-center rounded-2xl border border-edge bg-night-2 p-6 text-center">
          {current ? (
            <VoteCard key={read} index={read} total={steps.length} name={playerName(current.ballot.candidateId)} />
          ) : (
            <p className="text-mute">{steps.length} votes, read in a random order.</p>
          )}
        </div>

        {settledAt >= 0 && read > settledAt && !done ? (
          <p className="mt-4 text-center text-sm font-semibold text-gold">
            That settles it. No vote still to read can change who goes.
          </p>
        ) : null}

        {current ? <FlameTally lines={current.runningTally} nameOf={playerName} /> : null}

        <div className="mt-6 grid gap-3">
          {done ? (
            <button type="button" onClick={finishReveal} className="w-full rounded-full bg-fire py-4 font-semibold text-night">
              See the count
            </button>
          ) : (
            <button type="button" onClick={() => setRead(read + 1)} className="w-full rounded-full bg-fire py-4 font-semibold text-night">
              {read === 0 ? "Read the first vote" : "Read the next vote"}
            </button>
          )}
          {settledAt >= 0 && read > settledAt && !done ? (
            <button type="button" onClick={finishReveal} className="w-full rounded-full border border-edge py-3 text-sand hover:border-gold">
              Skip to the result
            </button>
          ) : null}
        </div>
      </Shell>
    );
  }

  // ---------- The count ----------
  if (stage === "count" && outcome) {
    return (
      <Shell step={isRevote ? "Week 3 · The revote" : "Week 3 · Tribal council"} title={outcome.needsRevote ? "It's level" : "The count"}>
        <HostLine name={host.name}>{outcome.summary}</HostLine>
        <CountList
          tally={outcome.tally}
          outIds={outcome.outIds}
          tiedIds={outcome.needsRevote ? outcome.tiedIds : []}
          nameOf={playerName}
        />
        <button
          type="button"
          onClick={outcome.needsRevote ? startRevote : torchOut}
          className="mt-6 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          {outcome.needsRevote ? "Run the revote" : "Put the torch out"}
        </button>
      </Shell>
    );
  }

  // ---------- The torch goes out ----------
  const outIds = outcome?.outIds ?? [];
  const meOut = outIds.includes(ME);
  return (
    <Shell step="Week 3 · Tribal council" title={meOut ? "Your torch is out" : `${outIds.map(playerName).join(" and ")}'s torch is out`}>
      <div className="mt-2 flex justify-center gap-10 py-6" aria-hidden>
        {outIds.map((id) => (
          <OutTorch key={id} />
        ))}
      </div>
      <HostLine name={meOut ? host.name : `${host.name}, to ${outIds.map(playerName).join(" and ")}`}>
        {hostLines(host, "torch-out")[0]}
      </HostLine>
      <p className="mt-4 text-mute">
        {meOut
          ? "You head to Exile Island tonight. You keep playing there, and the best of Exile fights their way back."
          : "They head to Exile Island tonight. They keep playing there, and one of them can fight their way back."}
      </p>
      <button type="button" onClick={again} className="mt-8 w-full rounded-full bg-fire py-4 font-semibold text-night">
        Run another council
      </button>
      <p className="mt-4 text-center text-sm text-mute">The other phones vote differently each time.</p>
    </Shell>
  );
}
