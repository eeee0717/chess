import * as ort from "./ort.wasm.min.mjs";

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
let session;

async function download(path, advance) {
  const response = await fetch(path, { cache: "force-cache" });
  if (!response.ok) throw new Error(`Pawn HTTP ${response.status}`);
  if (!response.body) return response.blob();
  const reader = response.body.getReader();
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) return new Blob(chunks);
    chunks.push(value);
    advance(value.byteLength);
  }
}

async function loadRuntime(advance) {
  if (typeof DecompressionStream === "undefined") return;
  const data = await download("./ort-wasm-simd-threaded.wasm.gz", advance);
  const header = new Uint8Array(await data.slice(0, 2).arrayBuffer());
  if (header[0] !== 0x1f || header[1] !== 0x8b) return data.arrayBuffer();
  return new Response(data.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

async function createSession(bytes) {
  let received = 0;
  let progress = 0;
  function advance(size) {
    if (!bytes) return;
    received += size;
    const percent = Math.min(99, Math.floor(received * 100 / bytes));
    if (percent === progress) return;
    progress = percent;
    self.postMessage({ progress });
  }
  const [binary, model] = await Promise.all([
    loadRuntime(advance).catch(() => undefined),
    download("./pawn.onnx", advance).then(data => data.arrayBuffer()),
  ]);
  if (bytes) self.postMessage({ progress: binary ? 100 : -1 });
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

self.onmessage = async ({ data: { pieces, aux, indices, prepare, bytes } }) => {
  try {
    session ??= await createSession(bytes);
    if (prepare) return self.postMessage({ ready: true });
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
