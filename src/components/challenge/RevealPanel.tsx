import type { Reveal } from "@/modules/challenge-engine";

/** What everybody put, once the deadline has gone. */
export function RevealPanel({ reveal }: { reveal: Reveal }) {
  return (
    <section className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">{reveal.heading}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {reveal.lines.map((line, i) => (
          <li key={i} className="text-txt">
            {line.who ? <span className="font-semibold text-sand">{line.who}: </span> : null}
            {line.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
