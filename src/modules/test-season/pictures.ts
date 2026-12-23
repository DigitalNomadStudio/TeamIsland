/**
 * A computer player's "photo": a drawing of a thing in a colour. About one in four is the
 * wrong colour on purpose, so there is something on the ladder worth sending to the bunker.
 */
import { seededOrder } from "@/modules/challenge-engine";

const THINGS: Record<string, string> = {
  mug: '<rect x="95" y="100" width="110" height="130" rx="14"/><path d="M205 125h22a22 22 0 0 1 22 22v28a22 22 0 0 1-22 22h-22" fill="none" stroke="C" stroke-width="16"/>',
  shirt: '<path d="M110 90l35-15q15 20 30 0l35 15 40 45-32 25-18-20v95H100v-95l-18 20-32-25z"/>',
  ball: '<circle cx="160" cy="160" r="75"/><path d="M95 130q65 40 130 0M95 195q65-40 130 0" fill="none" stroke="#0004" stroke-width="6"/>',
  book: '<path d="M80 95h150v140H80z"/><path d="M95 95v140" stroke="#0004" stroke-width="6"/>',
  hat: '<path d="M105 170q0-80 55-80t55 80z"/><rect x="65" y="165" width="190" height="22" rx="11"/>',
};

const WRONG = [
  { name: "grey", swatch: "#8b8f94" },
  { name: "brown", swatch: "#7a5230" },
  { name: "purple", swatch: "#7c4fb0" },
];

export const WRONG_COLOUR_PERCENT = 25;

export function pretendPhoto(args: { seed: string; me: string; name: string; colour: { name: string; swatch: string }; wrong: boolean }): string {
  const seed = `${args.seed}:photo:${args.me}`;
  const thing = seededOrder(Object.keys(THINGS), seed)[0];
  const colour = args.wrong ? seededOrder(WRONG, seed)[0] : args.colour;
  const safe = args.name.replace(/[<>&"]/g, "");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" fill="#d9cdb8"/>` +
    `<rect y="225" width="320" height="95" fill="#b59d7a"/><g fill="${colour.swatch}">${THINGS[thing].replace('"C"', `"${colour.swatch}"`)}</g>` +
    `<rect y="284" width="320" height="36" fill="#000a"/><text x="12" y="308" font-family="sans-serif" font-size="16" fill="#fff">${safe} · stand-in photo</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
