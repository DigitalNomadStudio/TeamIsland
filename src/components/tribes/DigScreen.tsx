"use client";

/**
 * Shell Dig in a season. Everybody hunts for their own shell, waits with their bandana, and
 * sees both tribes come out together. It stays up until they have seen that, so the last
 * one digging isn't pulled off the beach the moment the tribes are set.
 */
import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { bandanaName, stillDigging, tribeOf, tribesSet, type Player, type Season, type Tribe } from "@/modules/game-core";
import { shellHunt, type BandanaColour } from "@/modules/challenge-engine";
import { openMyShell, showTheTribes } from "@/app/season/[id]/tribes/actions";
import { ShellHunt } from "@/components/challenge/shells/ShellHunt";
import { BothTribes, CountIn } from "@/components/challenge/shells/TribesOut";

/** A good look at their own bandana before the tribes come out. */
const LOOK_MS = 2_500;

const colourOf = (hex?: string): BandanaColour | undefined => {
  const name = bandanaName(hex ?? "");
  return name === "red" || name === "blue" ? name : undefined;
};

export function DigScreen({
  season,
  players,
  tribes,
  user,
  runs,
  onDone,
}: {
  season: Season;
  players: Player[];
  tribes: Tribe[];
  user: User;
  runs: boolean;
  onDone: () => void;
}) {
  const me = players.find((p) => p.id === user.uid);
  const [finds] = useState(() =>
    shellHunt(`${season.id}:${user.uid}`, players.filter((p) => p.id !== user.uid && p.role !== "offsider").map((p) => p.displayName)),
  );
  const [opened] = useState(() => season.split?.dugIds?.includes(user.uid) ?? false);
  const [colour, setColour] = useState<BandanaColour>();
  const [cracked, setCracked] = useState(false);
  const [looked, setLooked] = useState(opened);
  const [counted, setCounted] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const waiting = stillDigging(season, players).filter((p) => p.id !== user.uid);
  const set = tribesSet(season);

  const open = useCallback(async () => {
    setProblem(null);
    try {
      const answer = await openMyShell(await user.getIdToken(), season.id);
      const found = colourOf(answer.colour);
      if (answer.ok && found) setColour(found);
      else setProblem(answer.message || "Your shell is stuck.");
    } catch {
      setProblem("No signal, so your shell is stuck.");
    }
  }, [user, season.id]);
  const found = useCallback(() => void open(), [open]);
  const count = useCallback(() => setCounted(true), []);

  useEffect(() => {
    if (!cracked) return;
    const timer = setTimeout(() => setLooked(true), LOOK_MS);
    return () => clearTimeout(timer);
  }, [cracked]);

  async function show() {
    setSending(true);
    setProblem(null);
    try {
      const answer = await showTheTribes(await user.getIdToken(), season.id);
      if (!answer.ok) setProblem(answer.message);
    } catch {
      setProblem("That did not go through. Try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  const stuck = problem ? (
    <p role="alert" className="mt-3 text-fire">
      {problem}{" "}
      {colour || !me ? null : (
        <button type="button" onClick={() => void open()} className="text-gold underline">
          Try again
        </button>
      )}
    </p>
  ) : null;
  const theRest = (
    <div className="mt-4 text-center">
      <p role="status" className="text-lg text-sand">
        {waiting.length === 0 ? "Here come the tribes…" : `Still digging: ${waiting.map((p) => p.displayName).join(", ")}`}
      </p>
      {runs && !set && !season.testSeason ? (
        <button type="button" disabled={sending} onClick={() => void show()} className="mt-3 rounded-full border border-edge px-5 py-2.5 text-txt disabled:opacity-50">
          {sending ? "One moment…" : "Show the tribes without waiting"}
        </button>
      ) : null}
    </div>
  );

  // Somebody running the season without a spot in it has no shell.
  if (!me || me.role === "offsider") {
    return (
      <>
        {theRest}
        {stuck}
      </>
    );
  }

  const mine = tribeOf(tribes, user.uid);
  const mineIs = colourOf(mine?.colour);
  if (set && mineIs && colour && looked) {
    if (!counted) return <CountIn onDone={count} />;
    const inTribe = (want: BandanaColour) =>
      (tribes.find((t) => colourOf(t.colour) === want)?.memberIds ?? []).map((id) => ({
        id,
        name: players.find((p) => p.id === id)?.displayName ?? "Somebody",
        me: id === user.uid,
      }));
    return (
      <>
        <BothTribes mine={mineIs} tribes={{ red: inTribe("red"), blue: inTribe("blue") }} />
        <button type="button" onClick={onDone} className="press mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Meet your tribe
        </button>
      </>
    );
  }

  if (opened && !colour) {
    return (
      <>
        <button type="button" onClick={() => void open()} className="press w-full rounded-full bg-fire py-4 font-semibold text-night">
          See your bandana again
        </button>
        {theRest}
        {stuck}
      </>
    );
  }
  return (
    <>
      <ShellHunt finds={finds} colour={colour} opened={opened} label={me.displayName} onFound={found} onOpen={() => setCracked(true)}>
        {theRest}
      </ShellHunt>
      {stuck}
    </>
  );
}
