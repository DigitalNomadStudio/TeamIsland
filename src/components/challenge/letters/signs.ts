/**
 * Pretend street signs, for the pretend players and for trying Letter Hunt away from a street.
 * A sign is drawn as a picture, so it goes through the same zooming and cutting as a real photo.
 */
export interface SignStyle {
  back: string;
  ink: string;
}

export const SIGN_STYLES: SignStyle[] = [
  { back: "#1f6b45", ink: "#ffffff" },
  { back: "#f4f1e8", ink: "#1b1b1b" },
  { back: "#1d4e89", ink: "#ffffff" },
  { back: "#5b3a24", ink: "#ffe9a8" },
];

export const STREETS = [
  "OCEAN ST", "PALM AVE", "WATTLE RD", "VICTORIA PDE", "KINGS WAY", "HILL LANE",
  "BAY RD", "FIG TREE DR", "CHURCH ST", "DUNE CT", "GUM GROVE", "MYRTLE PL",
];

export interface Sign {
  street: string;
  style: SignStyle;
}

/** A sign with this letter on it. `pick` chooses between them, and is the same every time. */
export function signWith(letter: string, pick: number): Sign {
  const has = STREETS.filter((s) => s.includes(letter));
  const from = has.length > 0 ? has : STREETS;
  return { street: from[pick % from.length], style: SIGN_STYLES[pick % SIGN_STYLES.length] };
}

/** The sign as a photo. `onScreen` is a cheat's one: a picture of a sign on a laptop. */
export function signPicture({ street, style }: Sign, onScreen = false): string {
  const scene = `
    <rect width="900" height="1200" fill="#9cc9e6"/>
    <circle cx="700" cy="220" r="150" fill="#dff0fa"/>
    <path d="M0 760 Q220 640 450 740 T900 700 V1200 H0Z" fill="#6f9a5d"/>
    <path d="M0 980 H900 V1200 H0Z" fill="#6b6b70"/>
    <rect x="430" y="420" width="36" height="640" fill="#8d9298"/>
    <rect x="110" y="400" width="680" height="190" rx="18" fill="${style.back}" stroke="#ffffff" stroke-width="8"/>
    <text x="450" y="530" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="104" textLength="${Math.min(620, street.length * 72)}" lengthAdjust="spacingAndGlyphs" fill="${style.ink}">${street}</text>`;
  const picture = onScreen
    ? `<rect width="900" height="1200" fill="#3a2f28"/>
       <rect x="60" y="230" width="780" height="620" rx="26" fill="#17181b"/>
       <svg x="90" y="260" width="720" height="560" viewBox="0 250 900 700" preserveAspectRatio="xMidYMid slice">${scene}</svg>
       <path d="M20 850 H880 L900 930 H0Z" fill="#b9bdc4"/>
       <path d="M120 260 L330 260 L190 820 L90 820 V260Z" fill="#ffffff" opacity="0.16"/>`
    : scene;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">${picture}</svg>`,
  )}`;
}
