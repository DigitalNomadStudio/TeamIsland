/**
 * The junior switch.
 *
 * The PRD's hard gate: no junior game ships until a child-safety adviser has reviewed the
 * junior pack and settings. While this is false the junior challenges are not in the
 * catalogue, the draw cannot reach them and the server will not open one, so nothing in a
 * season's own settings can turn them on.
 *
 * A constant and not a setting, on purpose. Switching it on is a change to the code, made
 * once, on Les's word, after the adviser has said yes in writing.
 */
export const JUNIOR_APPROVED: boolean = false;
