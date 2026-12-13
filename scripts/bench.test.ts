import { Chess } from "chess.js";
import { expect, test } from "nsh/test";
import { createGame } from "../src/game/state";

test("benchmark 400 legal plies without rendering", async () => {
  const reference = new Chess();
  let seed = 1;
  const moves = Array.from({ length: 400 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const options = reference.moves();
    return reference.move(options[seed % options.length]);
  });
  const game = createGame();
  const times: number[] = [];
  for (const move of moves) {
    if (times.length % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    const start = performance.now();
    game.play(move);
    times.push(performance.now() - start);
  }
  expect(game.position().moves.map(move => move.san)).toEqual(moves.map(move => move.san));
  expect(game.position().last?.after).toBe(reference.fen());
  const total = (samples: number[]) => samples.reduce((sum, time) => sum + time, 0).toFixed(3);
  console.log(`game.play ms: first 40 ${total(times.slice(0, 40))}, last 40 ${total(times.slice(-40))}, all ${total(times)}`);
}, 180000);
