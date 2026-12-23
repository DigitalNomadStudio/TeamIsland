"use client";

/**
 * A link tapped inside a chat app opens in that app's own little browser, where signing in
 * often fails and the camera may not work. So the first thing on the page is the way out.
 *
 * Nothing at all in a real browser.
 */
import { useState, useSyncExternalStore } from "react";

/** What the common in-app browsers call themselves. */
const INSIDE_AN_APP = /FBAN|FBAV|FB_IAB|Instagram|Messenger|WhatsApp|LinkedInApp|Snapchat|TikTok|musical_ly|\bLine\//i;

const never = () => () => {};

function whichPhone(): "none" | "android" | "apple" {
  const agent = navigator.userAgent;
  if (!INSIDE_AN_APP.test(agent)) return "none";
  return /android/i.test(agent) ? "android" : "apple";
}

export function OpenInBrowser() {
  const phone = useSyncExternalStore(never, whichPhone, () => "none" as const);
  const [copied, setCopied] = useState(false);
  if (phone === "none") return null;

  function leave() {
    const { host, pathname, search, hash, href } = window.location;
    window.location.href =
      phone === "android" ? `intent://${host}${pathname}${search}${hash}#Intent;scheme=https;end` : `x-safari-${href}`;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <aside className="border-b-2 border-gold bg-night-2 px-4 py-4">
      <div className="mx-auto max-w-md">
        <p className="text-xl text-sand">Open this in your browser first</p>
        <p className="mt-1 text-sm text-txt">
          You&apos;re inside another app. Signing in and the camera may not work in here.
        </p>
        <button type="button" onClick={leave} className="mt-3 w-full rounded-full bg-fire py-3 font-semibold text-night">
          Open in my browser
        </button>
        <button type="button" onClick={() => void copy()} className="mt-2 w-full rounded-full border border-edge py-3 text-txt">
          {copied ? "Copied. Now paste it into your browser" : "Or copy the link"}
        </button>
      </div>
    </aside>
  );
}
