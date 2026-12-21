import Link from "next/link";
import { getChallenge } from "@/modules/challenge-engine";
import { IN_PLAY, TEN, isAside, type TenItem } from "./ten";

/** One challenge in the list. A number means it's one we're going through. */
function Card({ item: t, number }: { item: TenItem; number?: number }) {
  const challenge = getChallenge(t.id);
  if (!challenge) return null;
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-2xl text-sand">
          {number === undefined ? "" : `${number}. `}
          {challenge.name}
        </h2>
        <span className="mt-1 shrink-0 text-xs text-mute">{challenge.minutes.typical} min</span>
      </div>
      <p className="mt-2 text-sm leading-snug text-txt">{challenge.copy.brief}</p>
      <p className="mt-2 text-sm text-mute">{t.decidedBy}</p>
      <p className={`mt-3 text-sm font-semibold ${t.ready ? "text-fire" : "text-mute"}`}>
        {t.ready ? "Play it" : "Being built"}
      </p>
    </>
  );
  return (
    <li className={number === undefined ? "opacity-70" : ""}>
      {t.ready ? (
        <Link href={`/try/${t.id}`} className="block rounded-2xl border border-edge bg-night-2 p-5">
          {body}
        </Link>
      ) : (
        <div className="rounded-2xl border border-edge/60 bg-night-2/50 p-5 opacity-70">{body}</div>
      )}
    </li>
  );
}

/** All of them in order, then the ones put aside. */
export function TestTen() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-4xl text-sand">Challenges to try</h1>
      <p className="mt-3 text-txt">
        Play one and see how it was scored. Pretend players fill in for the rest of the group.
      </p>

      <ol className="mt-6 space-y-3">
        {IN_PLAY.map((t, i) => (
          <Card key={t.id} item={t} number={i + 1} />
        ))}
      </ol>

      <h2 className="mt-10 text-2xl text-gold">Put aside for now</h2>
      <p className="mt-2 text-sm text-mute">Possibles. No season gets these until we bring them back.</p>
      <ul className="mt-4 space-y-3">
        {TEN.filter(isAside).map((t) => (
          <Card key={t.id} item={t} />
        ))}
      </ul>
    </div>
  );
}
