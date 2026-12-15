import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { spawnSync } from "node:child_process";
import { openingReplies } from "./pawn-replies.mjs";

const model = process.env.PAWN_MODEL || (existsSync(".models/pawn.onnx") ? ".models/pawn.onnx" : "models/pawn-412k-180m.onnx");
if (!existsSync(model)) throw new Error(`找不到 Pawn ONNX 模型 ${model}`);
const files = new Map([
  ["pawn.onnx", model],
  ["worker.mjs", "src/platform/web/pawn-worker.mjs"],
]);
for (const name of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  files.set(name, `node_modules/onnxruntime-web/dist/${name}`);
}
const hash = createHash("sha256");
for (const path of files.values()) hash.update(readFileSync(path));
const directory = `pawn-${hash.digest("hex").slice(0, 16)}`;
const out = ".nsh/pawn-web";
const result = spawnSync(process.execPath, ["scripts/nsh-tools.mjs", "package", "--target", "web", "--out", out], { stdio: "inherit" });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const root = `${out}/Chess`;
const index = `${root}/index.html`;
const html = readFileSync(index, "utf8");
if (!html.includes("</head>")) throw new Error("Unexpected NSH page");
mkdirSync(`${root}/${directory}`, { recursive: true });
for (const [name, path] of files) {
  const target = `${root}/${directory}/${name}`;
  copyFileSync(path, target);
  if (name.endsWith(".wasm")) writeFileSync(`${target}.gz`, gzipSync(readFileSync(path), { level: 9 }));
}
const replies = await openingReplies(model);
const bytes = statSync(model).size + statSync(`${root}/${directory}/ort-wasm-simd-threaded.wasm.gz`).size;
const page = html.replace("</head>", `<meta name="pawn-worker" content="./${directory}/worker.mjs" data-bytes="${bytes}">
<script type="application/json" id="pawn-replies">${JSON.stringify(replies)}</script>
</head>`);
writeFileSync(index, page);
writeFileSync(`${index}.gz`, gzipSync(page));
writeFileSync(`${index}.br`, brotliCompressSync(page));
console.log(`Pawn Web · ${root}/${directory}`);
