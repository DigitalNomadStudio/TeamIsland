"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The home button: Camp, at the top of every season screen and still there when you scroll.
 * Beside it, the way to see who you are signed in as, and to log out.
 */
export function CampLink({ seasonId }: { seasonId: string }) {
  const home = `/season/${seasonId}`;
  const here = usePathname() === home;
  return (
    <div className="absolute top-1 right-4 flex items-center gap-2 lg:right-8">
      <Link
        href="/seasons"
        aria-label="My account"
        className="press flex size-11 items-center justify-center rounded-full border-2 border-edge bg-night text-sand hover:border-gold hover:text-gold"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden>
          <circle cx="12" cy="8" r="4.5" />
          <path d="M3.5 21c0-4.7 3.8-7.5 8.5-7.5s8.5 2.8 8.5 7.5z" />
        </svg>
      </Link>
      <Link
        href={home}
        aria-current={here ? "page" : undefined}
        className={`press flex h-11 items-center gap-2 rounded-full border-2 px-4 font-display text-lg ${
          here ? "border-gold bg-night text-gold" : "border-fire bg-fire text-night hover:border-gold hover:bg-gold"
        }`}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
          <path d="M12 2.5 1.5 12H5v9h5v-6h4v6h5v-9h3.5z" />
        </svg>
        Camp
      </Link>
    </div>
  );
}
