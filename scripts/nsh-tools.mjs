import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const lock = JSON.parse(readFileSync("nsh.lock", "utf8"));
const library = lock.packages.find(pkg => pkg.name === "nsh-neobrutalism");
const home = process.env.NSH_HOME || join(homedir(), ".nsh");
const root = join(home, "nshms", library.dir);
const load = file => import(pathToFileURL(join(root, file)).href);

function runNsh(args, env = process.env) {
  const result = spawnSync("nsh", args, { stdio: "inherit", env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (!existsSync(join(root, "nsh.json"))) runNsh(["check"]);

const [command, ...args] = process.argv.slice(2);
if (command === "lint") {
  const { runCli } = await load("lint/cli.mjs");
  process.exitCode = runCli(args);
} else {
  const { withLlvmEnv } = await load("scripts/llvm-env.mjs");
  runNsh([command, ...args], withLlvmEnv());
}
