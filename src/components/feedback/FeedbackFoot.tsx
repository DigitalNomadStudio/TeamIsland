"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@/lib/firebase/auth";
import { FeedbackButton } from "./FeedbackButton";

/** Fetched when it is wanted, because it knows every challenge by name and this file is on every page. */
const ChallengeFeedback = dynamic(() => import("./ChallengeFeedback").then((m) => m.ChallengeFeedback));

/**
 * Pages that go without. A season has its own, in the test season's bar, and a real one
 * has none. The front page is for people who have never heard of us, and /c is somebody
 * helping with a photo.
 */
const WITHOUT = /^\/($|season\/|c\/|offline|feedback)/;

/**
 * The foot of a page. A button for anybody signed in, and on a challenge to try the box
 * itself, open and for anybody at all, so a friend can play it and say what they think.
 * Les's call, 26 December 2026. In the page, so it never covers a game.
 */
export function FeedbackFoot() {
  const path = usePathname();
  if (WITHOUT.test(path)) return null;
  return path.startsWith("/try/") ? <ChallengeFeedback key={path} path={path} /> : <Foot path={path} />;
}

function Foot({ path }: { path: string }) {
  const { user } = useUser();
  if (!user) return null;
  return (
    // Setup keeps a bar along the bottom of a phone, so it leaves room for that.
    <div className={`px-4 pt-10 text-center ${path === "/setup" ? "pb-28 lg:pb-6" : "pb-[calc(1.5rem+env(safe-area-inset-bottom))]"}`}>
      <FeedbackButton user={user} path={path} />
      <p className="mt-3 text-sm">
        <Link href="/feedback" className="text-mute underline hover:text-gold">
          See all the feedback
        </Link>
      </p>
    </div>
  );
}
