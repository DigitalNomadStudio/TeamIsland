/**
 * Taking everything out of a photo file that isn't the photo.
 *
 * A picture off a phone can carry where it was taken, what took it and a spare copy of
 * itself, all tucked in beside the image. Our own camera page doesn't put any of that in,
 * but a page can be got around, so the server takes it out of whatever arrives.
 */

/** What a decoder needs. Everything else between the start and the image is a note. */
const KEPT_APP_MARKERS = [
  0xe0, // the plain header
  0xee, // which colours the numbers mean
];

/**
 * The same photo with every note removed, or null if the bytes aren't a photo at all.
 * Nothing is re-drawn, so it looks exactly as it did.
 */
export function cleanJpeg(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let size = 2;
  let sawImage = false;
  const keep = (from: number, to: number) => {
    kept.push(bytes.subarray(from, to));
    size += to - from;
  };

  let at = 2;
  while (at + 1 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    // Any number of these can pad the gap before a marker.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0xd9) {
      if (!sawImage) return null;
      keep(at, at + 2);
      // Whatever follows the end is a second picture or somebody's notes. It isn't copied.
      const out = new Uint8Array(size);
      let offset = 0;
      for (const part of kept) {
        out.set(part, offset);
        offset += part.length;
      }
      return out;
    }
    if (at + 3 >= bytes.length) return null;
    const end = at + 2 + ((bytes[at + 2] << 8) | bytes[at + 3]);
    if (end > bytes.length || end < at + 4) return null;

    const isNote = (marker >= 0xe0 && marker <= 0xef && !KEPT_APP_MARKERS.includes(marker)) || marker === 0xfe;
    if (marker === 0xda) {
      // The image itself runs on from here until the next real marker.
      sawImage = true;
      let next = end;
      while (next + 1 < bytes.length) {
        if (bytes[next] === 0xff) {
          const m = bytes[next + 1];
          if (m !== 0x00 && m !== 0xff && !(m >= 0xd0 && m <= 0xd7)) break;
        }
        next += 1;
      }
      if (next + 1 >= bytes.length) return null;
      keep(at, next);
      at = next;
      continue;
    }
    if (!isNote) keep(at, end);
    at = end;
  }
  return null;
}
