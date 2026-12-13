import { execFileSync } from "node:child_process";
import { deepStrictEqual } from "node:assert";

const results = execFileSync("z3", ["scripts/invariants.smt2"], { encoding: "utf8" }).trim().split(/\s+/);
const properties = ["layout", "square indexing", "king safety", "terminal status"];
deepStrictEqual(results, properties.map(() => "unsat"));
console.log(`Verified ${properties.join(", ")}`);
