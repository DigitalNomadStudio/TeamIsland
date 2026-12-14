"use client";

/**
 * Finn's onboarding, one beat at a time: the story and the rules, then the
 * hand-over to the host.
 *
 * The words come from the guide module; this screen only pages through them.
 * Every beat shows what Finn says and the rule in one plain line under it, so a
 * player who skims still leaves knowing the game. Skip is always there: a
 * player who has done this before should never be made to sit through it.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import type { GuideBeat } from "@/modules/guide";
import { hostLines, type Host } from "@/modules/host";
import { HostAvatar } from "@/components/setup/HostAvatar";
import { HostIntroButton } from "@/components/setup/HostIntroButton";
import { FinnAvatar } from "./FinnAvatar";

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
  const beat = beats[step];
  const last = step === beats.length - 1;

  // Arrow keys page through, for anyone on a keyboard. The listener only ever
  // sets state from a key press, never on its own.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, beats.length - 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [beats.length]);

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-mute">
          How the island works · {step + 1} of {beats.length}
        </p>
        {!last && (
          <Link href={done.href} className="text-sm text-mute underline transition hover:text-sand">
            Skip
          </Link>
        )}
      </div>

      <ol className="mt-3 flex gap-1.5" aria-label="Progress">
        {beats.map((b, i) => (
          <li key={b.id} className="flex-1">
            <button
              type="button"
              onClick={() => setStep(i)}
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
            {beat.lines.map((line, i) =>
              line === beat.glitch ? (
                <p key={i} className="finn-glitch font-semibold text-gold">
                  {line}
                </p>
              ) : (
                <p key={i}>{line}</p>
              ),
            )}
          </div>
        </div>

        <p className="mt-4 flex items-start gap-2 text-sm text-sand-2">
          <span className="mt-0.5 rounded-full border border-gold/50 px-2 py-0.5 text-[0.65rem] font-semibold tracking-wider text-gold uppercase">
            In short
          </span>
          <span>{beat.takeaway}</span>
        </p>

        {beat.id === "hand-over" && <HandOver hosts={hosts} />}
      </section>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(s - 1, 0))}
          disabled={step === 0}
          className="rounded-md border border-edge px-4 py-2 text-sm text-mute transition hover:border-gold hover:text-sand disabled:invisible"
        >
          Back
        </button>
        {last ? (
          <Link
            href={done.href}
            className="rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold"
          >
            {done.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(s + 1, beats.length - 1))}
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
