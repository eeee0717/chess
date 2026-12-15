import { Chess } from "chess.js";
import { expect, test } from "nsh/test";
import { squareAt } from "../src/board/marks";
import { pawnOpponent } from "../src/engine/pawn";
import { createGame } from "../src/game/state";

test("Pawn uses exact legal opening replies before the runtime is ready and falls back on a miss", async () => {
  const chess = new Chess();
  chess.move("e4");
  const fen = chess.fen();
  let calls = 0;
  const pawn = pawnOpponent(async ({ indices }) => {
    calls++;
    return indices.map(() => 0);
  }, { [fen]: "d7d5" });
  expect(await pawn({ fen, legalUci: ["a7a6", "d7d5"] })).toBe("d7d5");
  expect(calls).toBe(0);
  expect(await pawn({ fen, legalUci: ["a7a6"] })).toBe("a7a6");
  expect(await pawn({ fen: new Chess().fen(), legalUci: ["d2d4"] })).toBe("d2d4");
  expect(calls).toBe(2);
});

test("Pawn encodes the moving side, castling, legal en passant and queen promotions", async () => {
  const opening = new Chess();
  const start = opening.fen();
  opening.move("e4");
  const reply = opening.fen();
  for (const san of ["a6", "e5", "d5"]) opening.move(san);
  for (const [fen, uci, aux, index] of [
    [start, "e2e4", [15, 0], 796],
    [reply, "e7e5", [15, 0], 796],
    [opening.fen(), "e5d6", [15, 4], 2347],
    ["r3k2r/8/8/8/8/8/8/4K2R b Kkq - 0 1", "e8g8", [7, 0], 262],
    ["4k3/P7/8/8/8/8/8/4K3 w - - 0 1", "a7a8q", [0, 0], 3128],
  ] as const) {
    const legalUci = new Chess(fen).moves({ verbose: true }).map(move => move.lan);
    const pawn = pawnOpponent(async input => {
      expect(input.aux).toEqual(aux);
      expect(input.pieces[4]).toBe(6);
      expect(input.pieces[60]).toBe(12);
      if (fen === reply) expect(input.pieces[36]).toBe(7);
      expect(new Set(input.indices).size).toBe(input.indices.length);
      return input.indices.map(candidate => candidate === index ? 1 : 0);
    });
    expect(await pawn({ fen, legalUci })).toBe(uci);
  }
});

test("Pawn breaks ties by UCI and rejects corrupt scores", async () => {
  const input = { fen: new Chess().fen(), legalUci: ["e2e4", "d2d4"] };
  expect(await pawnOpponent(async () => [1, 1])(input)).toBe("d2d4");
  for (const scores of [[], [1], [NaN, 0], [0, Infinity]]) {
    const result = await pawnOpponent(async () => scores)(input).catch(() => "rejected");
    expect(result).toBe("rejected");
  }
});

test("new games keep the current mode and only Pawn as White plays the first move", async () => {
  const game = createGame(undefined, async () => "d2d4");
  game.restart("pawn");
  for (let round = 0; round < 12; round++) {
    const player = game.player();
    expect(["w", "b"]).toContain(player);
    expect(game.computerTurn()).toBe(player === "b");
    await Promise.resolve();
    expect(game.position().moves.length).toBe(player === "b" ? 1 : 0);
    expect(game.player()).toBe(player);
    expect(game.canHumanMove()).toBe(true);
    game.finish("resign");
    game.restart();
  }
  game.restart("local");
  game.restart();
  await Promise.resolve();
  expect(game.player()).toBeUndefined();
  expect(game.position().moves.length).toBe(0);
});

test("only the current Pawn request may move even if the new game has the same FEN", async () => {
  const pending: ((move: string) => void)[] = [];
  const game = createGame(undefined, () => new Promise(resolve => pending.push(resolve)));
  game.start("b");
  game.choose("e2");
  game.select("d2");
  game.play(new Chess().move("d4"));
  expect(game.selected()).toBeUndefined();
  expect(game.position().moves.length).toBe(0);
  game.start("b");
  pending[0]("d2d4");
  await Promise.resolve();
  expect(game.position().moves.length).toBe(0);
  pending[1]("e2e4");
  await Promise.resolve();
  expect(game.position().last?.san).toBe("e4");
  expect(game.canHumanMove()).toBe(true);
  expect(squareAt({ x: 3.5, y: 6.5 }, true)).toBe("e7");
  game.choose("e7");
  game.choose("e5");
  game.finish("resign");
  pending[2]("g1f3");
  await Promise.resolve();
  expect(game.position().result).toEqual({ reason: "黑方投降", score: "1–0" });
  expect(game.position().moves.length).toBe(2);
});

test("retry keeps the position and uses the normal history and opening path", async () => {
  const replies = ["e2e4", "c7c5"];
  const game = createGame(undefined, async () => replies.shift()!);
  game.start("w");
  game.choose("e2");
  game.choose("e4");
  await Promise.resolve();
  expect(game.failed()).toBe(true);
  expect(game.position().last?.san).toBe("e4");
  game.retry();
  game.retry();
  await Promise.resolve();
  expect(game.failed()).toBe(false);
  expect(game.position().opening).toBe("Sicilian Defense");
  expect(game.position().moves.map(move => move.san)).toEqual(["e4", "c5"]);
  game.restart("local");
  expect(game.player()).toBeUndefined();
  expect(game.canHumanMove()).toBe(true);
});

test("Pawn stops at checkmate and never moves for both sides", async () => {
  const replies = ["e7e5", "d8h4"];
  let calls = 0;
  const game = createGame(undefined, async () => replies[calls++]);
  game.start("w");
  for (const san of ["f3", "g4"]) {
    game.play(new Chess(game.position().last?.after).move(san));
    await Promise.resolve();
  }
  expect(game.position().last?.san).toBe("Qh4#");
  expect(game.position().status).toBe("黑方获胜");
  expect(calls).toBe(2);
});
