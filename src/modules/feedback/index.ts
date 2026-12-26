/** Feedback for Claude. See README.md for the module interface. */
export * from "./types";
export {
  GUEST_ID,
  GUEST_NOTES_A_DAY,
  KIND_WORDS,
  MAX_ANSWER_CHARS,
  MAX_FEEDBACK_CHARS,
  MAX_GUEST_CHARS,
  MAX_NAME_CHARS,
  STATUS_WORDS,
  checkDraft,
  isKind,
  isStatus,
  noteAsText,
  notesAsText,
  readPath,
  sortNotes,
} from "./feedback";
