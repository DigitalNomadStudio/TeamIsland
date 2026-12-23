"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The home button: Camp, at the top of every season screen and still there when you scroll. */
export function CampLink({ seasonId }: { seasonId: string }) {
  const home = `/season/${seasonId}`;
  const here = usePathname() === home;
  return (
    <Link
      href={home}
      aria-current={here ? "page" : undefined}
      className={`press absolute top-1 right-4 flex h-11 items-center gap-2 rounded-full border-2 px-4 font-display text-lg lg:right-8 ${
        here ? "border-gold bg-night text-gold" : "border-fire bg-fire text-night hover:border-gold hover:bg-gold"
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
        <path d="M12 2.5 1.5 12H5v9h5v-6h4v6h5v-9h3.5z" />
      </svg>
      Camp
    </Link>
  );
}
