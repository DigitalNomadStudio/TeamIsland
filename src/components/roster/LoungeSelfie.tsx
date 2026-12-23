import Link from "next/link";
import type { Player } from "@/modules/game-core";
import { asksForSelfie } from "@/modules/gamification";
import { Face } from "@/components/faces/Face";

/** Your selfie, to take or take again. Not there at all for somebody who hasn't agreed to photos. */
export function LoungeSelfie({ me }: { me: Player }) {
  if (!asksForSelfie(me)) return null;
  return (
    <section
      className={`mt-8 flex flex-wrap items-center gap-4 rounded-md border bg-night-2 p-4 ${me.selfieAt ? "border-edge" : "border-gold"}`}
    >
      <Face id={me.id} name={me.displayName} size="lg" />
      <div className="min-w-48 flex-1">
        <h2 className="text-2xl text-gold">{me.selfieAt ? "Your selfie" : "Take your selfie"}</h2>
        <p className="mt-1 text-sm text-mute">
          {me.selfieAt
            ? "Your tribe's bandana goes on it once the tribes are set."
            : "So people know who you are. It gets your camera going before the first challenge, too."}
        </p>
        <Link
          href={`/season/${me.seasonId}/selfie`}
          className={`mt-3 inline-block rounded-full px-5 py-3 ${
            me.selfieAt ? "border border-edge text-txt hover:border-gold" : "bg-fire font-semibold text-night hover:bg-gold"
          }`}
        >
          {me.selfieAt ? "Take a new one" : "Take my selfie"}
        </Link>
      </div>
    </section>
  );
}
