/**
 * Carry the Fire: the board, turning a piece, and where the fire has got to.
 *
 * The idea of turning pieces until a network joins up is a very old one. The board, the
 * drawing and the rule for winning here are our own.
 *
 * Pure and seeded. No clock reads.
 */
import { mulberry32, seedFrom } from "./generate";
import { atLevel, type Level, type LevelTable } from "./levels";
import type { ChallengeInstance } from "./types";

/** The ways a path can leave a piece, added together: up, right, down, left. */
const WAYS = [1, 2, 4, 8] as const;

export interface FireBoard {
  columns: number;
  rows: number;
  /** Where the campfire is. It is a piece like the others, and it turns like them. */
  camp: number;
  /** Where the torches are. */
  torches: number[];
  /** Every piece as it is dealt, left to right and top to bottom: the ways out of it. */
  pieces: number[];
}

export interface FireSize {
  columns: number;
  rows: number;
  torches: number;
}

/**
 * One size for everybody at a level. Medium is Les's call, 19 December 2026. Never more than
 * six across, which keeps a piece big enough for a thumb, and the number of torches is
 * fixed, so nobody's board is an easier one by luck.
 */
export const FIRE_LEVELS = {
  easy: { columns: 5, rows: 6, torches: 9 },
  medium: { columns: 6, rows: 8, torches: 14 },
  hard: { columns: 6, rows: 9, torches: 16 },
} satisfies LevelTable<FireSize>;

/** A piece after some quarter turns to the right. */
export function turnPiece(piece: number, turns: number): number {
  let out = piece;
  for (let i = 0; i < turns % 4; i++) out = ((out << 1) | (out >> 3)) & 15;
  return out;
}

/** The next piece along in a direction, or -1 off the edge of the board. */
function nextTo(at: number, way: number, columns: number, rows: number): number {
  const x = at % columns;
  const y = Math.floor(at / columns);
  if (way === 0) return y > 0 ? at - columns : -1;
  if (way === 1) return x < columns - 1 ? at + 1 : -1;
  if (way === 2) return y < rows - 1 ? at + columns : -1;
  return x > 0 ? at - 1 : -1;
}

const ways = (piece: number) => WAYS.filter((w) => piece & w).length;

/**
 * Paths grown out from the campfire until every square has one. Never four ways out of a
 * piece, because a cross looks the same whichever way it is turned.
 */
function growPaths(columns: number, rows: number, camp: number, rand: () => number): number[] {
  const pieces: number[] = Array(columns * rows).fill(0);
  const reached = new Set([camp]);
  while (reached.size < pieces.length) {
    const edges = [...reached].flatMap((from) =>
      ways(pieces[from]) === 3
        ? []
        : [0, 1, 2, 3]
            .map((way) => ({ from, way, to: nextTo(from, way, columns, rows) }))
            .filter((e) => e.to !== -1 && !reached.has(e.to)),
    );
    // Boxed in by pieces that are already full. The caller grows another.
    if (edges.length === 0) return [];
    const { from, way, to } = edges[Math.floor(rand() * edges.length)];
    pieces[from] |= WAYS[way];
    pieces[to] |= WAYS[(way + 2) % 4];
    reached.add(to);
  }
  return pieces;
}

/**
 * The board worked out one certain step at a time, the way a person does it: no path runs
 * off the edge, a path has to be met by its neighbour, and two torches can't only light
 * each other. Null when that isn't enough and somebody would have to guess.
 */
function workOut({ columns, rows, torches, pieces }: FireBoard): number[] | null {
  const torch = new Set(torches);
  const could = pieces.map((p) => [...new Set([0, 1, 2, 3].map((t) => turnPiece(p, t)))]);
  for (let changed = true; changed; ) {
    changed = false;
    could.forEach((turns, i) => {
      const left = turns.filter((piece) =>
        WAYS.every((out, way) => {
          const open = (piece & out) !== 0;
          const to = nextTo(i, way, columns, rows);
          if (to === -1) return !open;
          if (open && torch.has(i) && torch.has(to)) return false;
          return could[to].some((other) => ((other & WAYS[(way + 2) % 4]) !== 0) === open);
        }),
      );
      if (left.length < turns.length) {
        could[i] = left;
        changed = true;
      }
    });
  }
  return could.every((turns) => turns.length === 1) ? could.map((turns) => turns[0]) : null;
}

/**
 * Whether nobody has to guess. About one board in five needs it somewhere, and those are
 * never dealt, so nobody loses to somebody who happened to get a kinder one.
 */
export function needsNoGuess(board: FireBoard): boolean {
  return workOut(board) !== null;
}

/** What a hint adds to the time. Les's call, 19 December 2026. */
export const FIRE_HINT_MS = 20_000;

/**
 * The next piece a hint would put right, and how many quarter turns it needs. It follows
 * the finished paths out from the campfire and stops at the first piece that is wrong, so
 * a hint carries the fire on from where it has got to. Null when there is nothing to fix.
 */
export function fireHint(board: FireBoard, pieces: number[]): { piece: number; turns: number } | null {
  const answer = workOut(board);
  if (!answer) return null;
  const seen = new Set([board.camp]);
  const queue = [board.camp];
  while (queue.length > 0) {
    const at = queue.shift() as number;
    if (pieces[at] !== answer[at]) {
      return { piece: at, turns: [1, 2, 3].find((t) => turnPiece(pieces[at], t) === answer[at]) as number };
    }
    WAYS.forEach((out, way) => {
      const to = nextTo(at, way, board.columns, board.rows);
      if (!(answer[at] & out) || to === -1 || seen.has(to)) return;
      seen.add(to);
      queue.push(to);
    });
  }
  return null;
}

/**
 * A board that can always be solved: the paths are grown joined up, and then every piece
 * is given a spin. The same seed and level deal the same board.
 */
export function fireBoard(seed: string, level?: Level): FireBoard {
  const { columns, rows, torches: wanted } = atLevel<FireSize>(FIRE_LEVELS, level);
  const rand = mulberry32(seedFrom(`fire:${seed}`));
  const camp = Math.floor(rows / 2) * columns + Math.floor(columns / 2);

  for (;;) {
    const joined = growPaths(columns, rows, camp, rand);
    const torches = joined.flatMap((piece, i) => (i !== camp && ways(piece) === 1 ? [i] : []));
    if (torches.length !== wanted) continue;
    const pieces = joined.map((piece) => turnPiece(piece, Math.floor(rand() * 4)));
    const board = { columns, rows, camp, torches, pieces };
    // A spin that leaves most of it done already is not much of a puzzle.
    if (torchesLit(board, pieces) <= 2 && needsNoGuess(board)) return board;
  }
}

/** The squares the fire has got to, following paths that meet from both sides. */
export function fireReaches(board: FireBoard, pieces: number[]): Set<number> {
  const alight = new Set([board.camp]);
  const queue = [board.camp];
  while (queue.length > 0) {
    const from = queue.pop() as number;
    WAYS.forEach((out, way) => {
      const to = nextTo(from, way, board.columns, board.rows);
      if (to === -1 || alight.has(to)) return;
      if (pieces[from] & out && pieces[to] & WAYS[(way + 2) % 4]) {
        alight.add(to);
        queue.push(to);
      }
    });
  }
  return alight;
}

/** How many torches are lit. All of them is the whole of the rule for finishing. */
export function torchesLit(board: FireBoard, pieces: number[]): number {
  const alight = fireReaches(board, pieces);
  return board.torches.filter((t) => alight.has(t)).length;
}

/**
 * What to rank somebody on who stopped before the end. Only ever compared with others who
 * stopped, so it goes on what was left to do, the torches still out or the ropes still
 * crossed, and not on who gave up first.
 */
export function stoppedShort(leftToDo: number): number {
  return leftToDo * 60_000;
}

/**
 * What a player's board is dealt from. A tribe playing as a side shares one, and can work
 * it out together. Once everybody is playing for themselves each gets their own, the same
 * size with the same number of torches, so a picture of somebody's answer is no use.
 */
export function boardSeed(instance: Pick<ChallengeInstance, "scope" | "seed" | "id">, playerId: string): string {
  const seed = instance.seed ?? instance.id;
  return instance.scope === "per-tribe" ? seed : `${seed}:${playerId}`;
}
