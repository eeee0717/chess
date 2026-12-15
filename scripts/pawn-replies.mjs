import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import * as ort from "onnxruntime-web/wasm";
import { pawnOpponent } from "../src/engine/pawn.ts";

export async function openingReplies(model) {
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(readFileSync(model));
  const tensor = values => new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [1, values.length]);
  const pawn = pawnOpponent(async ({ pieces, aux, indices }) => {
    const { policy } = await session.run({ pieces: tensor(pieces), aux: tensor(aux) });
    return indices.map(index => policy.data[index]);
  });
  const chess = new Chess();
  const replies = {};
  async function visit(side, remaining) {
    const legal = chess.moves({ verbose: true });
    if (chess.turn() === side) {
      const fen = chess.fen();
      const reply = await pawn({ fen, legalUci: legal.map(move => move.lan) });
      replies[fen] = reply;
      if (remaining > 1) {
        chess.move(reply);
        await visit(side, remaining - 1);
        chess.undo();
      }
    } else {
      for (const move of legal) {
        chess.move(move);
        await visit(side, remaining);
        chess.undo();
      }
    }
  }
  try {
    await visit("w", 2);
    await visit("b", 2);
    return replies;
  } finally {
    await session.release();
  }
}
