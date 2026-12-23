"use client";

/**
 * Finn's onboarding, one beat at a time: the story and the rules, then the
 * hand-over to the host.
 *
 * The words come from the guide module; this screen only pages through them.
 * Every beat shows what Finn says and the rule in one plain line under it, so a
 * player who skims still leaves knowing the game. Skip is always there: a
 * player who has done this before should never be made to sit through it.
 *
 * Finn talks only once asked. "Hear Finn" reads the beat on screen; from then
 * on every beat a player moves to is read as it opens, until they turn him off.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import type { GuideBeat } from "@/modules/guide";
import { hostLines, type Host } from "@/modules/host";
import { HostAvatar } from "@/components/setup/HostAvatar";
import { HostIntroButton } from "@/components/setup/HostIntroButton";
import { FinnAvatar } from "./FinnAvatar";
import { useFinnVoice } from "./useFinnVoice";

export function GuideWalkthrough({
  beats,
  hosts,
  done,
}: {
  beats: GuideBeat[];
  /** Who Finn hands over to: the season's host, or both when there is no season. */
  hosts: Host[];
  /** Where the player goes when Finn is finished, or skipped. */
  done: { href: string; label: string };
}) {
  const [step, setStep] = useState(0);
  const [voiceOn, setVoiceOn] = useState(false);
  const { speaking, say, stop } = useFinnVoice();
  const beat = beats[step];
  const last = step === beats.length - 1;

  /** Move to a beat, and read it if Finn's voice is on. Only ever from a tap or a key. */
  const go = (to: number) => {
    const next = Math.max(0, Math.min(to, beats.length - 1));
    if (next === step) return;
    setStep(next);
    if (voiceOn) say(beats[next].lines);
    else stop();
  };

  const toggleVoice = () => {
    if (voiceOn) {
      setVoiceOn(false);
      stop();
    } else {
      setVoiceOn(true);
      say(beat.lines);
    }
  };

  // Arrow keys page through, for anyone on a keyboard. The listener only ever
  // moves from a key press, never on its own.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") go(step + 1);
      if (e.key === "ArrowLeft") go(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-mute">
          How the island works · {step + 1} of {beats.length}
        </p>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleVoice}
            aria-pressed={voiceOn}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs whitespace-nowrap font-semibold uppercase tracking-wide transition ${
              voiceOn ? "border-gold text-gold" : "border-edge text-mute hover:border-mute hover:text-sand"
            }`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
              {voiceOn ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6m0-6-5 6" />}
            </svg>
            {voiceOn ? "Finn on" : "Hear Finn"}
          </button>
          {!last && (
            <Link href={done.href} onClick={stop} className="text-sm text-mute underline transition hover:text-sand">
              Skip
            </Link>
          )}
        </div>
      </div>

      <ol className="mt-3 flex gap-1.5" aria-label="Progress">
        {beats.map((b, i) => (
          <li key={b.id} className="flex-1">
            <button
              type="button"
              onClick={() => go(i)}
              aria-label={`${i + 1}. ${b.title}`}
              aria-current={i === step ? "step" : undefined}
              className={`block h-1.5 w-full rounded-full transition ${
                i < step ? "bg-fire" : i === step ? "bg-gold" : "bg-edge hover:bg-mute"
              }`}
            />
          </li>
        ))}
      </ol>

      {/* Keyed on the beat so the glitch plays again each time Finn hits it. */}
      <section key={beat.id} className="mt-8" aria-live="polite">
        <div className="flex items-end gap-4">
          <FinnAvatar className="size-20 sm:size-24" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">Finn, your guide</p>
            <h1 className="mt-1 text-4xl text-sand sm:text-5xl">{beat.title}</h1>
          </div>
        </div>

        <div className="relative mt-5 rounded-2xl border border-edge bg-night-2 p-5">
          {/* The bubble's tail, pointing back up at Finn. */}
          <span
            aria-hidden="true"
            className="absolute -top-2 left-8 size-4 rotate-45 border-t border-l border-edge bg-night-2"
          />
          <div className="space-y-3 text-lg leading-snug text-txt">
            {beat.lines.map((line, i) => {
              // While Finn talks, the line he is on stays bright and the rest dim.
              const quiet = speaking !== null && speaking !== i;
              return (
                <p
                  key={i}
                  className={`transition-opacity ${quiet ? "opacity-45" : ""} ${
                    line === beat.glitch ? "finn-glitch font-semibold text-gold" : ""
                  }`}
                >
                  {line}
                </p>
              );
            })}
          </div>
        </div>

        <p className="mt-4 flex items-start gap-2 text-sm text-sand-2">
          <span className="mt-0.5 shrink-0 rounded-full border border-gold/50 px-2 py-0.5 text-[0.65rem] font-semibold tracking-wider whitespace-nowrap text-gold uppercase">
            In short
          </span>
          <span>{beat.takeaway}</span>
        </p>

        {beat.id === "hand-over" && <HandOver hosts={hosts} />}
      </section>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => go(step - 1)}
          disabled={step === 0}
          className="rounded-md border border-edge px-4 py-2 text-sm text-mute transition hover:border-gold hover:text-sand disabled:invisible"
        >
          Back
        </button>
        {last ? (
          <Link
            href={done.href}
            onClick={stop}
            className="rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold"
          >
            {done.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => go(step + 1)}
            className="rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold"
          >
            Next
          </button>
        )}
      </div>
    </div>
  );
}

/** The host steps in: their face, their catchphrase, their recorded hello. */
function HandOver({ hosts }: { hosts: Host[] }) {
  return (
    <div className={`mt-6 grid gap-3 ${hosts.length > 1 ? "sm:grid-cols-2" : ""}`}>
      {hosts.map((host) => {
        const hello = hostLines(host, "welcome")[0];
        return (
          <div key={host.id} className="rounded-2xl border border-gold/60 bg-night-2 p-4">
            <div className="flex items-center gap-3">
              <HostAvatar hostId={host.id} name={host.name} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                  {hosts.length > 1 ? "Could be" : "Your host"}
                </p>
                <h2 className="text-2xl text-sand">{host.name}</h2>
              </div>
              <HostIntroButton name={host.name} src={host.introAudio} />
            </div>
            {hello && <p className="mt-3 text-sm leading-snug text-txt">&ldquo;{hello}&rdquo;</p>}
            <p className="mt-2 text-xs text-mute">&ldquo;{host.catchphrase}&rdquo;</p>
          </div>
        );
      })}
    </div>
  );
}
