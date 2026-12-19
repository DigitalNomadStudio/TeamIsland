/**
 * Build the Bridges: the islands, which of them face each other, and whether they are all
 * joined up.
 *
 * Joining numbered dots with lines that can't cross is a very old pencil puzzle. The board,
 * the drawing and the rule for winning here are our own.
 *
 * Pure and seeded. No clock reads.
 */
import { mulberry32, seedFrom } from "./generate";

export interface Island {
  column: number;
  row: number;
  /** How many bridges it has to have. */
  wants: number;
}

/** Two islands facing each other with only water between, so a bridge could go there. */
export interface Crossing {
  a: number;
  b: number;
  /** Side to side, and not up and down. */
  across: boolean;
}

export interface BridgeBoard {
  columns: number;
  rows: number;
  islands: Island[];
  crossings: Crossing[];
}

/** One size for everybody. Seven across leaves each square big enough for a thumb. */
export const BRIDGE_SIZE = { columns: 7, rows: 9, islands: 20 };

/** What a hint adds to the time, the same as Carry the Fire. It takes about twenty to do it all. */
export const BRIDGE_HINT_MS = 20_000;

/** Two side by side is the most that fit. */
const MOST = 2;

/** How many times over the board it takes to work out. About one in four is this hard, and the rest are never dealt. */
const ROUNDS = { least: 5, most: 7 };

/** Every pair that faces each other, with at least a square of water between. */
export function crossingsOf(islands: Pick<Island, "column" | "row">[]): Crossing[] {
  return islands.flatMap((from, a) =>
    [true, false].flatMap((across) => {
      const [line, along] = across ? (["row", "column"] as const) : (["column", "row"] as const);
      const next = islands
        .map((to, b) => ({ to, b }))
        .filter(({ to }) => to[line] === from[line] && to[along] > from[along])
        .sort((p, q) => p.to[along] - q.to[along])[0];
      return next && next.to[along] - from[along] > 1 ? [{ a, b: next.b, across }] : [];
    }),
  );
}

/** Whether a bridge on one would run over a bridge on the other. */
function overlaps(islands: Pick<Island, "column" | "row">[], one: Crossing, two: Crossing): boolean {
  if (one.across === two.across) return false;
  const [flat, tall] = one.across ? [one, two] : [two, one];
  const row = islands[flat.a].row;
  const column = islands[tall.a].column;
  return (
    column > islands[flat.a].column && column < islands[flat.b].column && row > islands[tall.a].row && row < islands[tall.b].row
  );
}

/** The bridges already built that are in the way of one. */
export function inTheWay(board: BridgeBoard, at: number, bridges: number[]): number[] {
  return board.crossings.flatMap((c, i) => (bridges[i] > 0 && overlaps(board.islands, board.crossings[at], c) ? [i] : []));
}

/** How many bridges an island has. */
export function bridgesOn(board: BridgeBoard, island: number, bridges: number[]): number {
  return board.crossings.reduce((sum, c, i) => sum + (c.a === island || c.b === island ? bridges[i] : 0), 0);
}

/** The islands you can walk to from one, itself included. */
function walkFrom(board: BridgeBoard, start: number, bridges: number[]): Set<number> {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length > 0) {
    const at = queue.pop() as number;
    board.crossings.forEach((c, i) => {
      if (bridges[i] === 0 || (c.a !== at && c.b !== at)) return;
      const to = c.a === at ? c.b : c.a;
      if (!seen.has(to)) {
        seen.add(to);
        queue.push(to);
      }
    });
  }
  return seen;
}

/** Islands with exactly the bridges they want. */
export function islandsDone(board: BridgeBoard, bridges: number[]): number {
  return board.islands.filter((island, i) => bridgesOn(board, i, bridges) === island.wants).length;
}

/** Every island has its number, and you can walk from any of them to any other. */
export function allJoined(board: BridgeBoard, bridges: number[]): boolean {
  return islandsDone(board, bridges) === board.islands.length && walkFrom(board, 0, bridges).size === board.islands.length;
}

/** What a tap between two islands does: so many bridges there now, or why not. */
export type BridgeMove =
  | { count: number }
  | { blocked: "crossing"; crossings: number[] }
  | { blocked: "full"; islands: number[] };

/**
 * One more bridge, up to two, and then back to none. An island never takes more than it
 * wants, so a tap that would give it too many takes the bridge away, or does nothing if
 * there isn't one.
 */
export function bridgeMove(board: BridgeBoard, at: number, bridges: number[]): BridgeMove {
  const { a, b } = board.crossings[at];
  const crossings = inTheWay(board, at, bridges);
  if (crossings.length > 0) return { blocked: "crossing", crossings };
  const islands = [a, b].filter((k) => bridgesOn(board, k, bridges) >= board.islands[k].wants);
  if (bridges[at] === 0 && islands.length > 0) return { blocked: "full", islands };
  return { count: bridges[at] === MOST || islands.length > 0 ? 0 : bridges[at] + 1 };
}

/** Islands that have all their bridges but no way to the rest, so something has to change. */
export function islandsCutOff(board: BridgeBoard, bridges: number[]): number[] {
  return board.islands.flatMap((_, k) => {
    const group = walkFrom(board, k, bridges);
    const finished = [...group].every((i) => bridgesOn(board, i, bridges) === board.islands[i].wants);
    return finished && group.size < board.islands.length ? [k] : [];
  });
}

interface Workings {
  answer: number[];
  /** The crossings in the order they can be worked out, easiest first. */
  order: number[];
  rounds: number;
}

/**
 * The board worked out one certain step at a time, the way a person does it: an island can
 * only have so many each way, bridges can't cross, and no few islands can be finished off by
 * themselves. Null when that isn't enough and somebody would have to guess.
 */
function workOut(board: BridgeBoard): Workings | null {
  const { islands, crossings } = board;
  const least = crossings.map(() => 0);
  const most = crossings.map(() => MOST);
  const over = crossings.map((one) => crossings.flatMap((two, i) => (overlaps(islands, one, two) ? [i] : [])));
  const on = islands.map((_, k) => crossings.flatMap((c, i) => (c.a === k || c.b === k ? [i] : [])));
  const order: number[] = [];

  /** Building this many here would finish off a few islands with no way to the rest. */
  const cutsOff = (at: number, count: number): boolean => {
    const trial = least.map((l, i) => (i === at ? count : l));
    const group = walkFrom(board, crossings[at].a, trial);
    if (group.size === islands.length || !group.has(crossings[at].b)) return false;
    return [...group].every((k) => bridgesOn(board, k, trial) === islands[k].wants);
  };

  for (let rounds = 1; ; rounds++) {
    const before = [...least, ...most].join();
    islands.forEach(({ wants }, k) => {
      for (const i of on[k]) {
        const others = on[k].filter((j) => j !== i);
        most[i] = Math.min(most[i], wants - others.reduce((sum, j) => sum + least[j], 0));
        least[i] = Math.max(least[i], wants - others.reduce((sum, j) => sum + most[j], 0));
      }
    });
    crossings.forEach((_, i) => {
      if (least[i] > 0) over[i].forEach((j) => (most[j] = 0));
    });
    crossings.forEach((_, i) => {
      while (most[i] > least[i] && cutsOff(i, most[i])) most[i]--;
    });
    if (least.some((l, i) => l > most[i])) return null;
    crossings.forEach((_, i) => {
      if (least[i] === most[i] && !order.includes(i)) order.push(i);
    });
    if (order.length === crossings.length) return allJoined(board, least) ? { answer: least, order, rounds } : null;
    if ([...least, ...most].join() === before) return null;
  }
}

/** Whether nobody has to guess. Boards that need one are never dealt. */
export function bridgesNeedNoGuess(board: BridgeBoard): boolean {
  return workOut(board) !== null;
}

/**
 * Islands grown out from the first one, each joined to the one before. Islands facing each
 * other are joined up as well now and then, so it isn't all one long trail.
 */
function grow(rand: () => number): BridgeBoard | null {
  const { columns, rows, islands: wanted } = BRIDGE_SIZE;
  const pick = (n: number) => Math.floor(rand() * n);
  const islands = [{ column: pick(columns), row: pick(rows) }];
  const built: { a: number; b: number; count: number }[] = [];
  /** What is on each square: an island, a bridge, or only water. */
  const taken = new Set([islands[0].row * columns + islands[0].column]);
  const isIsland = (column: number, row: number) => islands.some((i) => i.column === column && i.row === row);

  for (let go = 0; go < 600 && islands.length < wanted; go++) {
    const from = pick(islands.length);
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][pick(4)];
    const far = 2 + pick(3);
    const squares = Array.from({ length: far }, (_, i) => ({
      column: islands[from].column + dx * (i + 1),
      row: islands[from].row + dy * (i + 1),
    }));
    const end = squares[far - 1];
    if (end.column < 0 || end.column >= columns || end.row < 0 || end.row >= rows) continue;
    if (squares.some((s) => taken.has(s.row * columns + s.column))) continue;
    // Two islands side by side would leave no water to build over.
    if ([[0, 1], [1, 0], [0, -1], [-1, 0]].some(([x, y]) => isIsland(end.column + x, end.row + y))) continue;
    squares.forEach((s) => taken.add(s.row * columns + s.column));
    islands.push(end);
    built.push({ a: from, b: islands.length - 1, count: 1 + pick(2) });
  }
  if (islands.length < wanted) return null;

  const crossings = crossingsOf(islands);
  const bridges = crossings.map((c) => built.find((b) => (b.a === c.a && b.b === c.b) || (b.a === c.b && b.b === c.a))?.count ?? 0);
  crossings.forEach((c, i) => {
    if (bridges[i] > 0 || rand() < 0.5) return;
    if (crossings.some((other, j) => bridges[j] > 0 && overlaps(islands, c, other))) return;
    bridges[i] = 1 + pick(2);
  });
  const bare: BridgeBoard = { columns, rows, crossings, islands: islands.map((i) => ({ ...i, wants: 0 })) };
  return { ...bare, islands: islands.map((i, k) => ({ ...i, wants: bridgesOn(bare, k, bridges) })) };
}

/** A board with one answer that never needs a guess. The same seed deals the same board. */
export function bridgeBoard(seed: string): BridgeBoard {
  const rand = mulberry32(seedFrom(`bridges:${seed}`));
  for (;;) {
    const board = grow(rand);
    const rounds = board ? workOut(board)?.rounds : undefined;
    if (board && rounds && rounds >= ROUNDS.least && rounds <= ROUNDS.most) return board;
  }
}

/**
 * The one place a hint puts right, and how many bridges go there. One that shouldn't be
 * there comes out first, because it spoils everything after it. Then it is whichever can be
 * worked out soonest. Null when there is nothing to fix.
 */
export function bridgeHint(board: BridgeBoard, bridges: number[]): { crossing: number; count: number } | null {
  const workings = workOut(board);
  if (!workings) return null;
  const { answer, order } = workings;
  const crossing = order.find((i) => bridges[i] > answer[i]) ?? order.find((i) => bridges[i] < answer[i]);
  return crossing === undefined ? null : { crossing, count: answer[crossing] };
}
