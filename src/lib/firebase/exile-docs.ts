/**
 * What the server keeps about Exile Island beyond the players and the tribes.
 * Shared by the code that writes it and the chats, so it holds types and paths
 * and nothing that runs.
 *
 *   seasons/{s}/exile/week-{p}      how the two Exile tribes went, and the twist
 *   seasons/{s}/exile/return-{p}    the return duel, decided
 *   seasons/{s}/exile/message-{p}   who sent the one anonymous message
 *
 * The server's alone. Two of the three are secrets: a twist nobody may warn the
 * main game about, and whose words the host read out.
 */
import type { ChosenTwist, DuelRow, WeekWin } from "@/modules/exile";
import { paths } from "./collections";

export interface ExileWeekDoc {
  kind: "week";
  period: number;
  settledAt: string;
  /** Null when nobody on Exile Island had a go, so nobody won it. */
  win: WeekWin | null;
  twist?: ChosenTwist;
  /** When the host said it, which is when it landed. */
  saidAt?: string;
}

export interface ExileReturnDoc {
  kind: "return";
  period: number;
  decidedAt: string;
  winnerId: string | null;
  rows: DuelRow[];
}

export interface ExileMessageDoc {
  kind: "message";
  period: number;
  sentAt: string;
  /** Never leaves the server, except onto a chat-safety case. */
  fromPlayerId: string;
  lineId: string;
  /** Waiting for a person: the word list stopped it. */
  held: boolean;
}

export type ExileDoc = ExileWeekDoc | ExileReturnDoc | ExileMessageDoc;

export const exilePaths = {
  all: (seasonId: string) => `${paths.season(seasonId)}/exile`,
  week: (seasonId: string, period: number) => `${paths.season(seasonId)}/exile/week-${period}`,
  comeback: (seasonId: string, period: number) => `${paths.season(seasonId)}/exile/return-${period}`,
  message: (seasonId: string, period: number) => `${paths.season(seasonId)}/exile/message-${period}`,
} as const;
