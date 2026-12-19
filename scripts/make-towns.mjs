/**
 * Makes src/modules/places/towns.json from the GeoNames list of places with more than
 * 15,000 people (cities15000.txt, CC BY 4.0, https://download.geonames.org/export/dump/).
 *
 *   node scripts/make-towns.mjs path/to/cities15000.txt
 */
import { readFileSync, writeFileSync } from "node:fs";

/** Abandoned, historical or destroyed. Nobody lives there to take a photo. */
const GONE = new Set(["PPLQ", "PPLH", "PPLW", "PPLCH"]);

const rows = readFileSync(process.argv[2], "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => line.split("\t"))
  .filter((c) => !GONE.has(c[7]))
  .map((c) => {
    const thousands = Math.round(Number(c[14]) / 1000);
    return [c[1], c[8], Number(c[4]).toFixed(3), Number(c[5]).toFixed(3), thousands >= 500 ? thousands : ""].join("|");
  });

// One long string and not a list, so the type checker has nothing to chew on.
writeFileSync("src/modules/places/towns.json", JSON.stringify({ source: "GeoNames, CC BY 4.0", rows: rows.join("\n") }) + "\n");
console.log(`${rows.length} towns`);
