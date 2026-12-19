/**
 * The two small things a contact's browser remembers: a random number, so one person helps
 * one player, and the way back to a photo they sent. Neither says who they are.
 *
 * A browser can refuse to remember anything. Then the number lasts as long as the page.
 */
const HELPER = "teamisland-helper";
const sentKey = (token: string) => `teamisland-sent-${token}`;

let thisPage: string | null = null;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Nothing more to be done about it.
  }
}

export function helperNumber(): string {
  const known = read(HELPER) ?? thisPage;
  if (known) return known;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  thisPage = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  write(HELPER, thisPage);
  return thisPage;
}

export const receiptFor = (token: string): string | undefined => read(sentKey(token)) ?? undefined;
export const rememberReceipt = (token: string, receipt: string): void => write(sentKey(token), receipt);
