/**
 * Messaging. See README.md for the module interface.
 *
 * Four files: the room model, chat safety, the messages themselves and the
 * timed drops. Moderation case handling lives in Admin, not here.
 */
export * from "./types";
export * from "./screening";
export {
  EXILE_MESSAGES_PER_PERIOD,
  ROOM_KINDS,
  allRoomKinds,
  createRoomCheck,
  exileMessageCheck,
  findLeaks,
  findRoom,
  membershipId,
  outGroupIsSealed,
  planRoomChanges,
  playerSide,
  roomAccess,
  roomId,
  roomLeaks,
  roomMembers,
  seasonMemberships,
  seasonRooms,
  visibleRooms,
  writableRooms,
} from "./rooms";
export {
  MAX_MESSAGE_LENGTH,
  MAX_EXILE_MESSAGE_LENGTH,
  checkMessage,
  sendMessage,
  deliverExileMessage,
  removeMessage,
  visibleMessages,
} from "./messages";
export type {
  Message,
  MessageCheck,
  MessageRefusal,
  MessageStatus,
  SendArgs,
  ExileDeliveryArgs,
} from "./messages";
export {
  ROOM_ORDER,
  chatSections,
  chatSettings,
  chatStateFrom,
  exileClosedAt,
  periodAt,
  playerMadeRoomId,
  roomTitle,
  safetyLine,
  whoCanRead,
} from "./state";
export type { ChatSections, ChatStateInput, StoredTribe } from "./state";
export {
  scheduleDrop,
  isClaimed,
  isLive,
  isExpired,
  minutesLeft,
  liveDrops,
  heldBy,
  checkClaim,
  claimDrop,
  spendDrop,
  dropSummary,
} from "./drops";
export type { Drop, DropKind, DropCheck, DropRefusal, ClaimArgs, ScheduleArgs } from "./drops";
