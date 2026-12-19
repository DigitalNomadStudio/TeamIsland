# Places

Turns a spot on the globe into the name of the nearest town. One function, `townNear`.

**Owns:** the list of towns in `towns.json`, and what a spot is called.
**Talks to:** nobody. Faraway Friends on the server asks it where a photo came from.

- The list is ours to carry so that nobody's position is ever sent to a map service.
- It holds places of 1,000 people or more, which takes in most suburbs. A suburb is named
  with its city, and anywhere smaller gets its nearest neighbour, so that the name never
  comes close to saying whose house it is.
- Server only. The list is about five megabytes, so no screen should import this.
- The list is from GeoNames under CC BY 4.0, which asks for a credit. It's at the end of
  the Faraway Friends results. Make it again with `scripts/make-towns.mjs`.
