/**
 * The name of the town nearest a spot, out of a list we carry ourselves. Asking a map
 * service would mean sending it somebody's position, and these are people who aren't even
 * playing.
 *
 * Server only: the list is about five megabytes.
 */
import data from "./towns.json";

interface Town {
  name: string;
  country: string;
  lat: number;
  lng: number;
  /** In thousands. Nought for anywhere under half a million. */
  people: number;
}

/** Further than this and it's "near" somewhere. */
const NEAR_KM = 60;
/** Further than this and no name means anything. */
const TOO_FAR_KM = 500;
/** A suburb is named with its city when the city's middle is this close. */
const CITY_KM = 20;

let towns: Town[] | null = null;

function all(): Town[] {
  towns ??= data.rows.split("\n").map((row) => {
    const [name, country, lat, lng, people] = row.split("|");
    return { name, country, lat: Number(lat), lng: Number(lng), people: Number(people) };
  });
  return towns;
}

const RAD = Math.PI / 180;

function km(lat: number, lng: number, t: Town): number {
  const h =
    Math.sin(((t.lat - lat) * RAD) / 2) ** 2 +
    Math.cos(lat * RAD) * Math.cos(t.lat * RAD) * Math.sin(((t.lng - lng) * RAD) / 2) ** 2;
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const countries = new Intl.DisplayNames("en-AU", { type: "region" });

/** "Brixton, London, United Kingdom". Null in the middle of an ocean. */
export function townNear({ lat, lng }: { lat: number; lng: number }): string | null {
  let best: Town | null = null;
  let away = Infinity;
  let city: Town | null = null;
  for (const t of all()) {
    const d = km(lat, lng, t);
    if (d < away) [best, away] = [t, d];
    if (d <= CITY_KM && t.people > (city?.people ?? 0)) city = t;
  }
  if (!best || away > TOO_FAR_KM) return null;
  const country = countries.of(best.country) ?? best.country;
  const parts = [best.name, ...(city && city !== best && city.country === best.country && city.people > best.people ? [city.name] : []), country];
  // Singapore, Singapore.
  const said = parts.filter((p, i) => p !== parts[i - 1]).join(", ");
  return away > NEAR_KM ? `Near ${said}` : said;
}
