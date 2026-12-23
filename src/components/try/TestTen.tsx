import Link from "next/link";
import { getChallenge } from "@/modules/challenge-engine";
import { IN_PLAY, TEN, isAside, isBig, type TenItem } from "./ten";

/** One challenge: its name, which opens to what it is and a way to play it. */
function Row({ item: t, number }: { item: TenItem; number?: number }) {
  const challenge = getChallenge(t.id);
  if (!challenge) return null;
  return (
    <li>
      {/* The shared name means opening one closes the last. */}
      <details name="challenge" className="group rounded-2xl border border-edge bg-night-2 open:border-gold">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
          <h3 className="text-xl text-sand">
            {number === undefined ? "" : `${number}. `}
            {challenge.name}
          </h3>
          <span className="shrink-0 text-gold transition group-open:rotate-180" aria-hidden>
            ▼
          </span>
        </summary>
        <div className="px-5 pb-5">
          <p className="leading-snug text-txt">{challenge.copy.brief}</p>
          <p className="mt-2 text-sm text-mute">{t.decidedBy}</p>
          {t.ready ? (
            <Link
              href={`/try/${t.id}`}
              className="mt-4 flex min-h-12 items-center justify-center rounded-full bg-fire font-semibold text-night"
            >
              Play it
            </Link>
          ) : (
            <p className="mt-3 text-sm text-mute">Being built</p>
          )}
        </div>
      </details>
    </li>
  );
}

/** The small ones first, numbered so people can talk about them, then the big ones and the ones put aside. */
export function TestTen() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-4xl text-sand">The challenges</h1>
      <p className="mt-3 text-txt">Tap a name to see what it is, then play it. Pretend players fill in for the rest of the group.</p>

      <h2 className="mt-8 text-2xl text-gold">Small challenges</h2>
      <ol className="mt-4 space-y-2">
        {IN_PLAY.filter((t) => !isBig(t)).map((t, i) => (
          <Row key={t.id} item={t} number={i + 1} />
        ))}
      </ol>

      <h2 className="mt-10 text-2xl text-gold">Big challenges</h2>
      <p className="mt-2 text-sm text-mute">The whole tribe plays together.</p>
      <ul className="mt-4 space-y-2">
        {IN_PLAY.filter(isBig).map((t) => (
          <Row key={t.id} item={t} />
        ))}
      </ul>

      <h2 className="mt-10 text-2xl text-gold">Put aside for now</h2>
      <p className="mt-2 text-sm text-mute">No season gets these until we bring them back.</p>
      <ul className="mt-4 space-y-2">
        {TEN.filter(isAside).map((t) => (
          <Row key={t.id} item={t} />
        ))}
      </ul>
    </div>
  );
}
