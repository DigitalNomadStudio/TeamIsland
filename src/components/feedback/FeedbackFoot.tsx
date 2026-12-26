"use client";

import { usePathname } from "next/navigation";
import { useUser } from "@/lib/firebase/auth";
import { FeedbackButton } from "./FeedbackButton";

/**
 * Pages that go without. A season has its own, in the test season's bar, and a real one
 * has none. The front page is for people who have never heard of us, and /c is somebody
 * helping with a photo.
 */
const WITHOUT = /^\/($|season\/|c\/|offline|feedback)/;

/** The feedback button at the foot of a page, for anybody signed in. In the page, so it never covers a game. */
export function FeedbackFoot() {
  const path = usePathname();
  return WITHOUT.test(path) ? null : <Foot path={path} />;
}

function Foot({ path }: { path: string }) {
  const { user } = useUser();
  if (!user) return null;
  return (
    <div className="px-4 pt-10 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
      <FeedbackButton user={user} path={path} />
    </div>
  );
}
