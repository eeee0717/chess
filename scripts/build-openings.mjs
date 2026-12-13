import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Chess } from "chess.js";

function openingName(name) {
  if (name.startsWith("Formation: ")) return name.slice("Formation: ".length);
  if (name.includes("London System")) return "London System";
  const family = name.split(/[:,]/)[0];
  if (family === "King's Pawn Game") return "King's Pawn Opening";
  if (family === "Queen's Pawn Game" || family === "Queen's Pawn") return "Queen's Pawn Opening";
  return family;
}

const directory = process.argv[2];
if (!directory) throw new Error("Usage: node scripts/build-openings.mjs <chess-openings directory>");
const positions = new Map();
for (const group of "abcde") {
  const data = readFileSync(join(directory, `${group}.tsv`), "utf8");
  for (const row of data.trim().split(/\r?\n/).slice(1)) {
    const [, name, pgn] = row.split("\t");
    const chess = new Chess();
    chess.loadPgn(pgn);
    const key = chess.hash();
    const label = openingName(name);
    if (positions.has(key) && positions.get(key) !== label) throw new Error(`Ambiguous opening: ${name}`);
    positions.set(key, label);
  }
}

const families = new Map();
for (const [hash, title] of positions) {
  if (!families.has(title)) families.set(title, []);
  families.get(title).push(hash.padStart(16, "0"));
}
const entries = Object.fromEntries(Array.from(families, ([title, hashes]) =>
  [title, Buffer.from(hashes.join(""), "hex").toString("base64")]));
const output = `export const families: Record<string, string> = ${JSON.stringify(entries, null, 2)};\n`;
writeFileSync(new URL("../src/game/openings.generated.ts", import.meta.url), output);
console.log(`${positions.size} positions, ${families.size} titles`);
