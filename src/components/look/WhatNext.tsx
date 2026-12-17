"use client";

/**
 * The end of the trail. Most people here are waiting on somebody else's invite;
 * one of them might be the person who sends it.
 */
import { useState } from "react";
import Link from "next/link";
import { headsUpMessage } from "@/modules/guide";

export function WhatNext() {
  const [said, setSaid] = useState<string | null>(null);

  const send = async () => {
    const text = headsUpMessage(window.location.origin);
    setSaid(null);
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {
        // Backed out of the share sheet, so nothing went.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Copied. Paste it into your group chat.");
    } catch {
      setSaid("Your browser would not copy that. Send them the address of this page instead.");
    }
  };

  return (
    <section className="relative border-t border-edge bg-night px-4 py-16 lg:px-8">
      <div className="mx-auto grid max-w-4xl gap-10 md:grid-cols-2">
        <div>
          <h2 className="text-4xl text-gold">Waiting on an invite?</h2>
          <p className="mt-3 max-w-prose text-lg leading-snug text-mute">
            Sit tight. When the season opens you&rsquo;ll get a link, and it&rsquo;s first in, best dressed.
          </p>
        </div>
        <div>
          <h2 className="text-4xl text-gold">Want to run one?</h2>
          <p className="mt-3 max-w-prose text-lg leading-snug text-mute">
            Let your group have a look around first, then set the season up when you&rsquo;re ready.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void send()}
              className="rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold"
            >
              Tell my group
            </button>
            <Link
              href="/setup"
              className="rounded-md border border-edge px-5 py-3 text-lg text-sand transition hover:border-gold"
            >
              Set up a season
            </Link>
          </div>
          {said && (
            <p role="status" className="mt-3 text-sand">
              {said}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
