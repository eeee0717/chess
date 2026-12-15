import * as ort from "./ort.wasm.min.mjs";

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
let session;

async function loadRuntime() {
  if (typeof DecompressionStream === "undefined") return;
  const response = await fetch("./ort-wasm-simd-threaded.wasm.gz");
  if (!response.ok) return;
  const data = await response.blob();
  const header = new Uint8Array(await data.slice(0, 2).arrayBuffer());
  if (header[0] !== 0x1f || header[1] !== 0x8b) return data.arrayBuffer();
  return new Response(data.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

async function createSession() {
  const [binary, model] = await Promise.all([
    loadRuntime().catch(() => undefined),
    fetch("./pawn.onnx").then(response => {
      if (!response.ok) throw new Error(`Pawn HTTP ${response.status}`);
      return response.arrayBuffer();
    }),
  ]);
  ort.env.wasm.wasmBinary = binary;
  try {
    return await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["wasm"] });
  } finally {
    delete ort.env.wasm.wasmBinary;
  }
}

function tensor(values) {
  return new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [1, values.length]);
}

self.onmessage = async ({ data: { pieces, aux, indices } }) => {
  try {
    session ??= await createSession();
    const { policy, value } = await session.run({ pieces: tensor(pieces), aux: tensor(aux) });
    if (indices === undefined) {
      const logit = value?.type === "float32" && value.data.length === 1 ? value.data[0] : null;
      self.postMessage({ value: Number.isFinite(logit) ? logit : null });
      return;
    }
    if (policy.type !== "float32" || policy.dims.join() !== "1,4096") throw new Error("Invalid Pawn policy");
    const scores = indices.map(index => policy.data[index]);
    if (!scores.every(Number.isFinite)) throw new Error("Invalid Pawn scores");
    self.postMessage({ scores });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
