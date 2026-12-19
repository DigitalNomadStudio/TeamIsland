/**
 * Where this phone is, asked for once and only from a tap. Roughly is plenty over these
 * distances, so it never waits on the satellites and it never follows anybody about.
 */
export type PlaceAnswer =
  | { ok: true; place: { lat: number; lng: number; accuracy: number } }
  | { ok: false; message: string };

const BLOCKED =
  "Your phone is keeping your location from us. Tap the small button beside the web address, find the settings for this website, and change Location to Allow. Then try again.";
const LOST = "Your phone couldn't work out where it is. Check that location is turned on, go near a window or outside, and try again.";

export function whereAmI(): Promise<PlaceAnswer> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({ ok: false, message: LOST });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ ok: true, place: { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy } }),
      (e) => resolve({ ok: false, message: e.code === e.PERMISSION_DENIED ? BLOCKED : LOST }),
      { enableHighAccuracy: false, timeout: 20_000, maximumAge: 5 * 60_000 },
    );
  });
}
