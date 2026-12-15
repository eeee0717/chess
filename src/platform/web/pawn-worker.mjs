import * as ort from "./ort.wasm.min.mjs";

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
let session;

function tensor(values) {
  return new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [1, values.length]);
}

self.onmessage = async ({ data: { pieces, aux, indices } }) => {
  try {
    session ??= await ort.InferenceSession.create("./pawn.onnx", { executionProviders: ["wasm"] });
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
