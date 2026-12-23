import type { Metadata } from "next";
import Link from "next/link";
import checklist from "../../../docs/build-progress.json";
import { buildOverall, buildParts } from "@/lib/build-progress";
import { IslandScene } from "@/components/progress/IslandScene";
import { ProgressBoard, Ring } from "@/components/progress/ProgressBoard";

/** For people helping with the build. Nothing links here, and search engines are asked to skip it. */
export const metadata: Metadata = {
  title: "Building the island · TeamIsland",
  description: "Where the build is up to.",
  robots: { index: false, follow: false },
};

export default function ProgressPage() {
  const parts = buildParts(checklist);
  const all = buildOverall(parts);
  const counts = [
    { label: "Finished", n: all.finished, dot: "bg-gold" },
    { label: "Under way", n: all.underway, dot: "bg-fire" },
    { label: "Not started", n: all.notStarted, dot: "border-2 border-mute/60" },
  ];
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <div className="mx-auto w-full max-w-6xl px-4 py-8">
        <header className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">Where the build is up to</p>
            <h1 className="mt-2 text-5xl text-gold sm:text-6xl">Building the island</h1>
            <p className="mt-3 max-w-lg text-lg text-sand-2">
              The first season is <b className="text-gold">{all.pct}%</b> built: <b className="text-gold">{all.done}</b> of{" "}
              <b className="text-gold">{all.total}</b> pieces done.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {counts.map((c) => (
                <li key={c.label} className="flex items-center gap-2 rounded-full border border-edge bg-night-2 px-3 py-1.5 text-sm text-mute">
                  <span aria-hidden="true" className={`size-2.5 rounded-full ${c.dot}`} />
                  {c.label} <b className="text-txt">{c.n}</b>
                </li>
              ))}
            </ul>
          </div>
          <svg viewBox="-100 -100 200 200" role="img" aria-label={`First season ${all.pct} percent built`} className="size-44">
            <defs>
              <linearGradient id="pg-ring" gradientUnits="objectBoundingBox" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0" stopColor="#ff7417" />
                <stop offset="1" stopColor="#ffc142" />
              </linearGradient>
            </defs>
            <circle r={92} fill="#1c1710" stroke="#3a2f20" />
            <Ring r={74} width={16} pct={all.pct} />
            <text y={12} textAnchor="middle" fontSize={44} fill="#ffc142" className="font-display">{all.pct}%</text>
            <text y={36} textAnchor="middle" fontSize={12} fontWeight={700} letterSpacing="1.6" fill="#cdbb98">BUILT</text>
          </svg>
        </header>
        <ProgressBoard parts={parts}>
          <IslandScene />
        </ProgressBoard>
        <footer className="mt-10 max-w-2xl text-sm text-mute">
          Every part of the game is broken into the pieces it needs. The percentage is pieces built out of pieces
          needed. The big screen comes after the first season, so it is shown but not counted.
        </footer>
      </div>
    </main>
  );
}
