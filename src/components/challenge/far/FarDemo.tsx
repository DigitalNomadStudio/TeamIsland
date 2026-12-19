"use client";

/**
 * Faraway Friends with nobody else there. You make the link, then you are the person you sent
 * it to, then you are back with your tribe for the reveal. The screens are the real ones.
 * Only the other players are made up, and your photo never leaves your phone.
 */
import { useState } from "react";
import { ContactCamera } from "@/components/camera-link/ContactCamera";
import { PRACTICE_LINK } from "@/components/camera-link/practice";
import type { PhotoState } from "@/lib/firebase/far-server";
import { FarLink } from "./FarLink";
import { FarReveal } from "./FarReveal";
import { Postcard } from "./Postcard";
import { PRETEND, demoFar, kmFromHome, type FarAway } from "./demoFar";

type Step = "you" | "them" | "reveal" | "over";

const panel = "mt-8 rounded-2xl border-2 border-dashed border-gold/60 p-5";

export function FarDemo({ seed, pose, names, recap }: { seed: string; pose: string; names: string[]; recap: string }) {
  const [step, setStep] = useState<Step>("you");
  const [token, setToken] = useState<string | undefined>(undefined);
  const [near, setNear] = useState<FarAway>(PRETEND[3]);
  /** What came back. No image means they skipped the camera. */
  const [back, setBack] = useState<{ place: FarAway; image?: string } | null>(null);
  const [gone, setGone] = useState(false);

  const photo: PhotoState = !back ? "none" : gone ? "gone" : "there";
  const km = back ? kmFromHome(back.place) : undefined;
  const { reveal, postcards } = demoFar(seed, names, { km, photo });

  function go(to: Step) {
    setStep(to);
    window.scrollTo(0, 0);
  }

  function arrive(image?: string) {
    // The longer one counts, here as in a season.
    if (!back || kmFromHome(near) > kmFromHome(back.place)) {
      setBack({ place: near, image });
      setGone(false);
    }
  }

  const mine = back?.image && !gone ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={back.image} alt="The photo you took" className="max-h-88 w-full rounded-2xl border border-edge bg-night-2 object-contain" />
  ) : (
    <Postcard place={back?.place ?? near} who="you" />
  );

  if (step === "them") {
    return (
      // Over the top of everything, because the person with the link sees none of the rest.
      <div className="fixed inset-0 z-20 overflow-y-auto bg-night">
      <div className="mx-auto w-full max-w-md px-4 pt-4 pb-16">
        <p className="mb-5 rounded-xl border border-dashed border-gold/60 p-3 text-sm text-txt">
          You&apos;re now the person who got the link, near <strong className="text-sand">{near.name}</strong>. They&apos;d see your
          first name. Here it says Sam.
        </p>
        <ContactCamera
          practice
          link={{ ...PRACTICE_LINK, pose }}
          onSend={async (image) => {
            arrive(image);
            return { ok: true, kept: true };
          }}
        />
        <div className={panel}>
          <button
            type="button"
            onClick={() => {
              if (back?.place !== near) arrive();
              go("you");
            }}
            className="w-full rounded-full border border-gold py-3 text-gold"
          >
            {back?.place === near ? "Go back to being you" : "Skip the camera, use a pretend photo"}
          </button>
        </div>
      </div>
      </div>
    );
  }

  if (step === "reveal") {
    return (
      <FarReveal
        reveal={reveal}
        picture={(line) => (line.mine ? mine : <Postcard place={postcards[line.entryId]} who={line.playerName} />)}
        doneLabel="Finish"
        onDone={() => go("over")}
      />
    );
  }

  if (step === "over") {
    return (
      <div className="rounded-2xl border border-edge bg-night-2 p-5">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The host&apos;s recap</p>
        <p className="mt-2 text-lg text-txt">{recap}</p>
        <p className="mt-3 text-sm text-mute">In a season, the tribe with fewer kilometres goes to council.</p>
      </div>
    );
  }

  return (
    <div>
      <FarLink
        far={{
          mine: { token, km, photo },
          from: "pretend",
          urlFor: () => `${window.location.origin}/c/practice`,
          makeLink: async () => {
            setToken("practice");
            return null;
          },
          refresh: async () => {},
          loadPhoto: async () => back?.image ?? null,
          takeDown: async () => {
            setGone(true);
            return null;
          },
          picture: back && !back.image ? <Postcard place={back.place} who="you" /> : undefined,
        }}
      />
      {token ? (
        <div className={panel}>
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Only here, for trying it out</p>
          <p className="mt-2 text-txt">
            {back
              ? "Send it to somebody further away, or skip ahead to when the day is up."
              : "Nobody is really waiting for your link, so be the person you sent it to. Where do they live?"}
          </p>
          <div role="group" aria-label="Where they live" className="mt-3 flex flex-wrap gap-2">
            {PRETEND.map((p) => (
              <button
                key={p.name}
                type="button"
                aria-pressed={p === near}
                onClick={() => setNear(p)}
                className={`min-h-11 rounded-full border px-4 text-sm ${p === near ? "border-gold bg-gold font-semibold text-night" : "border-edge text-txt"}`}
              >
                {p.name}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go("them")} className="mt-4 w-full rounded-full bg-fire py-3 font-semibold text-night">
            Open the link as them
          </button>
          <button type="button" onClick={() => go("reveal")} className="mt-3 w-full rounded-full border border-gold py-3 text-gold">
            Skip to when the day is up
          </button>
        </div>
      ) : null}
    </div>
  );
}
