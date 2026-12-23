/**
 * What the computer players send where a person sends a photo.
 *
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

const SKIN = ["#f2cda9", "#e0ac7e", "#c68642", "#9a6238", "#6f4427"];
const HAIR = ["#1d1712", "#4a2e1b", "#8a5a2b", "#d9a441", "#a8442a", "#8f8f8f"];
const BACKDROP = ["#7fb7a8", "#e3b266", "#8fa9cf", "#d98c6a", "#a7b56b"];
const HAIRCUT = [
  '<path d="M66 118q-6-72 62-72t62 72q-14-34-62-34t-62 34z"/>',
  '<path d="M60 176q-14-132 68-132t68 132h-22q8-86-46-92-54 6-46 92z"/>',
  '<circle cx="128" cy="44" r="22"/><path d="M66 112q0-62 62-62t62 62q-24-30-62-30t-62 30z"/>',
  '<circle cx="78" cy="84" r="26"/><circle cx="108" cy="62" r="28"/><circle cx="148" cy="62" r="28"/><circle cx="178" cy="84" r="26"/>',
];
const MOUTH = ["M104 160q24 24 48 0", "M106 164q22 10 44 0", "M108 162q26 18 44-6"];

/** A computer player's "selfie": a drawn face, the same one every time. */
export function pretendFace(playerId: string): string {
  const pick = <T,>(from: T[], what: string) => seededOrder(from, `face:${what}:${playerId}`)[0];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="${pick(BACKDROP, "back")}"/>` +
    `<g fill="${pick(SKIN, "skin")}"><rect x="104" y="176" width="48" height="60"/><path d="M40 256q8-40 88-40t88 40z"/>` +
    `<circle cx="64" cy="128" r="12"/><circle cx="192" cy="128" r="12"/><ellipse cx="128" cy="126" rx="62" ry="72"/></g>` +
    `<g fill="${pick(HAIR, "hair")}">${pick(HAIRCUT, "cut")}</g>` +
    `<circle cx="104" cy="122" r="7" fill="#1d1712"/><circle cx="152" cy="122" r="7" fill="#1d1712"/>` +
    `<path d="${pick(MOUTH, "mouth")}" fill="none" stroke="#1d1712" stroke-width="6" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
