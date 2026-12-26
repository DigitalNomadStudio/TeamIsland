"use client";

/** The season is made: the link for everybody else, and the way in. */
import { useState } from "react";
import Link from "next/link";

export function TestSeasonReady({ seasonId, link, people }: { seasonId: string; link: string; people: number }) {
  const [copied, setCopied] = useState(false);

  async function send() {
    try {
      if (navigator.share) await navigator.share({ title: "TeamIsland", text: "Come and play a test season.", url: link });
      else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
      }
    } catch {
      // They closed the share sheet. The link is still on the screen.
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <h1 className="text-4xl text-sand sm:text-5xl">Your test season is ready</h1>
      {people > 0 ? (
        <>
          <p className="mt-3 max-w-prose text-mute">
            Send this link to {people === 1 ? "the other player" : `the other ${people} players`}. If you start before
            everybody is in, the computer takes the empty spots.
          </p>
          <p className="mt-4 rounded-2xl border border-gold bg-gold/10 p-5 text-xl break-all text-sand select-all">{link}</p>
          <button type="button" onClick={() => void send()} className="mt-3 rounded-full border border-edge px-5 py-2.5 text-txt hover:border-gold">
            {copied ? "Copied" : "Send the link"}
          </button>
        </>
      ) : (
        <p className="mt-3 max-w-prose text-mute">Every other spot is played by the computer, so you can start straight away.</p>
      )}
      <p className="mt-8">
        <Link
          href={`/season/${seasonId}/departure-lounge`}
          className="inline-block rounded-md bg-fire px-6 py-3 font-display text-xl text-night hover:bg-gold"
        >
          Go to the departure lounge
        </Link>
      </p>
    </div>
  );
}
