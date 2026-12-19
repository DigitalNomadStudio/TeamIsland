# Places

Turns a spot on the globe into the name of the nearest town. One function, `townNear`.

**Owns:** the list of towns in `towns.json`, and what a spot is called.
**Talks to:** nobody. Faraway Friends on the server asks it where a photo came from.

- The list is ours to carry so that nobody's position is ever sent to a map service.
- It holds places of more than about 15,000 people, which takes in many suburbs of big
  cities. A suburb is named with its city, and a village gets its nearest bigger town.
- Server only. The list is about a megabyte, so no screen should import this.
- The list is from GeoNames under CC BY 4.0, which asks for a credit. It's at the end of
  the Faraway Friends results. Make it again with `scripts/make-towns.mjs`.
