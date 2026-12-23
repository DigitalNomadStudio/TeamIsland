/**
 * Where the build is up to, counted from docs/build-progress.json. Behind the
 * /progress page only: nothing in the game reads it.
 */
export interface BuildPiece {
  component: string;
  name: string;
  about: string;
  /** Needed for the first season. False means it comes later, and is not counted. */
  mvp: boolean;
  milestone: string;
  done: boolean;
}

export interface BuildPart {
  id: string;
  name: string;
  about: string;
  mvp: boolean;
  pieces: { name: string; done: boolean }[];
  done: number;
  total: number;
  pct: number;
}

export interface BuildOverall {
  pct: number;
  done: number;
  total: number;
  finished: number;
  underway: number;
  notStarted: number;
}

/** Never rounds up to 100 while a piece is still missing. */
const percent = (done: number, total: number) =>
  total === 0 ? 0 : done === total ? 100 : Math.min(99, Math.round((100 * done) / total));

/** One entry a part, in the order the checklist has them, which is season order. */
export function buildParts(pieces: BuildPiece[]): BuildPart[] {
  const parts = new Map<string, BuildPart>();
  for (const p of pieces) {
    let part = parts.get(p.component);
    if (!part) {
      part = { id: p.component, name: p.name, about: p.about, mvp: p.mvp, pieces: [], done: 0, total: 0, pct: 0 };
      parts.set(p.component, part);
    }
    part.pieces.push({ name: p.milestone, done: p.done });
    part.total += 1;
    if (p.done) part.done += 1;
    part.pct = percent(part.done, part.total);
  }
  return [...parts.values()];
}

/** The first season as a whole. Parts that come later are left out. */
export function buildOverall(parts: BuildPart[]): BuildOverall {
  const first = parts.filter((p) => p.mvp);
  const done = first.reduce((n, p) => n + p.done, 0);
  const total = first.reduce((n, p) => n + p.total, 0);
  return {
    pct: percent(done, total),
    done,
    total,
    finished: first.filter((p) => p.done === p.total).length,
    underway: first.filter((p) => p.done > 0 && p.done < p.total).length,
    notStarted: first.filter((p) => p.done === 0).length,
  };
}
