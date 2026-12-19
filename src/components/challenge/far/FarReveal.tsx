"use client";

/**
 * The reveal: one player at a time, shortest first, with both tribes' kilometres climbing
 * as they go. The sums are done before it starts. This only decides when to show them.
 */
import { useState, type ReactNode } from "react";
import { kmWords } from "@/modules/challenge-engine";
import type { FarReveal as Reveal, RevealLine } from "@/lib/firebase/far-server";

const card = "rounded-2xl border border-edge bg-night-2 p-5";
const names = new Intl.ListFormat("en-AU", { style: "long", type: "conjunction" });

const called = (l: RevealLine) => (l.mine ? "You" : l.playerName);

export function FarReveal({
  reveal,
  picture,
  doneLabel,
  onDone,
}: {
  reveal: Reveal;
  /** The photo for a line. Only ever asked for the one on the screen. */
  picture: (line: RevealLine) => ReactNode;
  doneLabel: string;
  onDone: () => void;
}) {
  /** How many have been read out. Null before it starts. */
  const [at, setAt] = useState<number | null>(null);
  const sent = reveal.lines.filter((l) => l.km !== null);
  const nothing = reveal.lines.filter((l) => l.km === null && !l.struck);
  const top = reveal.tribes.filter((t) => t.rank === 1);

  function go(to: number) {
    setAt(to);
    window.scrollTo(0, 0);
  }

  /** What each tribe has so far. Only what counts towards the total. */
  const soFar = (tribeId: string, upTo: number) =>
    Number(sent.slice(0, upTo).reduce((n, l) => (l.tribeId === tribeId && l.counts ? n + (l.km as number) : n), 0).toFixed(1));

  if (at === null) {
    return (
      <div>
        <p className="text-lg leading-snug text-txt">
          {sent.length === 0
            ? "Time's up, and not one photo came back. Nobody banked a kilometre."
            : `Time's up. ${sent.length === 1 ? "One photo" : `${sent.length} photos`} came back, and nobody has seen the numbers.`}
        </p>
        {nothing.length > 0 && sent.length > 0 ? (
          <p className="mt-3 text-txt">Nothing came back for {names.format(nothing.map((l) => (l.mine ? "you" : l.playerName)))}.</p>
        ) : null}
        <button
          type="button"
          onClick={() => go(sent.length === 0 ? 0 : 1)}
          className="mt-6 w-full rounded-full bg-fire py-4 text-lg font-semibold text-night"
        >
          {sent.length === 0 ? "See the tribes" : "Show me the first one"}
        </button>
      </div>
    );
  }

  const bars = (upTo: number) => (
    <Bars
      rows={[...reveal.tribes]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((t) => ({ ...t, km: upTo > sent.length ? t.km : soFar(t.id, upTo) }))}
      most={Math.max(...reveal.tribes.map((t) => t.km), 1)}
    />
  );

  if (at > 0 && at <= sent.length) {
    const line = sent[at - 1];
    const tribe = reveal.tribes.find((t) => t.id === line.tribeId);
    // Only those already read out, so nobody's result is given away early.
    const same = line.town ? sent.slice(0, at - 1).filter((l) => l.town === line.town) : [];
    return (
      <div>
        <p className="text-sm text-mute">
          {at} of {sent.length}
        </p>
        <div className="mt-2" key={line.entryId}>
          {picture(line)}
        </div>
        <div role="status" className="mt-4 text-center">
          <p className="text-txt">
            <strong className="text-sand">{called(line)}</strong>, {tribe?.name}
          </p>
          <p className="font-display text-5xl text-gold">{kmWords(line.km as number)}</p>
          {line.town ? <p className="mt-1 text-txt">📍 {line.town}</p> : null}
          {same.length > 0 ? <p className="mt-1 text-sm text-gold">The same place as {names.format(same.map((l) => (l.mine ? "you" : l.playerName)))}.</p> : null}
          {line.counts ? null : (
            <p className="mt-1 text-sm text-mute">Not added on. The best {reveal.best} from each tribe count, so the bigger tribe gets no head start.</p>
          )}
        </div>
        <div className="mt-5">{bars(at)}</div>
        <button type="button" onClick={() => go(at + 1)} className="mt-6 w-full rounded-full bg-fire py-4 text-lg font-semibold text-night">
          {at === sent.length ? "Who won?" : at === sent.length - 1 ? "Show me the last one" : "Next"}
        </button>
        {at < sent.length - 1 ? (
          <button type="button" onClick={() => go(sent.length + 1)} className="mt-3 w-full rounded-full border border-edge py-3 text-txt">
            Skip to the end
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <div role="status" className="rounded-2xl border border-gold bg-gold/10 p-6 text-center">
        <p className="font-display text-4xl text-sand">{top.length === 1 ? `${top[0].name} wins` : "Dead level"}</p>
        <p className="mt-2 text-txt">
          {top.length === 1 && reveal.tribes.length === 2
            ? `By ${kmWords(Number((top[0].km - (reveal.tribes.find((t) => t.rank !== 1)?.km ?? 0)).toFixed(1)))}.`
            : "There's nothing between them on kilometres."}
        </p>
      </div>
      <div className="mt-5">{bars(Infinity)}</div>
      {reveal.tribes.map((t) => (
        <section key={t.id} className={`mt-4 ${card}`}>
          <h2 className="text-2xl text-gold">{t.name}</h2>
          <ul className="mt-2 space-y-2">
            {reveal.lines
              .filter((l) => l.tribeId === t.id)
              .toReversed()
              .map((l) => (
                <li key={l.entryId} className={`flex justify-between gap-3 text-sm ${l.mine ? "font-semibold text-sand" : "text-txt"}`}>
                  <span>
                    {called(l)}
                    {l.town ? <span className="block text-xs font-normal text-mute">📍 {l.town}</span> : null}
                  </span>
                  <span className="text-right text-mute tabular-nums">
                    {l.km !== null ? `${kmWords(l.km)}${l.counts ? "" : ", not counted"}` : l.struck ? "struck by the bunker" : "nothing back"}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {reveal.lines.some((l) => l.town) ? (
        // The list's licence asks for this line. It isn't a service we use, so it isn't advertising one.
        <p className="mt-3 text-center text-xs text-mute">Town names from GeoNames, CC BY 4.0</p>
      ) : null}
      <button type="button" onClick={onDone} className="mt-6 w-full rounded-full bg-fire py-4 text-lg font-semibold text-night">
        {doneLabel}
      </button>
    </div>
  );
}

function Bars({ rows, most }: { rows: { id: string; name: string; colour: string; km: number }[]; most: number }) {
  return (
    <ul className="space-y-3">
      {rows.map((t) => (
        <li key={t.id}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="font-semibold text-sand">{t.name}</span>
            <span className="text-txt tabular-nums">{kmWords(t.km)}</span>
          </div>
          <div className="mt-1 h-4 overflow-hidden rounded-full border border-edge bg-night">
            <div
              className="h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none"
              style={{ width: `${(t.km / most) * 100}%`, backgroundColor: t.colour || "var(--color-gold)" }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
