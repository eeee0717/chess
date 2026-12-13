import { expect, test } from "nsh/test";
import { createGame } from "../src/game/state";

test("opening follows the position, stays after leaving the book and resets", () => {
  const game = createGame();
  for (const square of ["e2", "e4", "e7", "e5"] as const) game.choose(square);
  expect(game.position().opening).toBe("King's Pawn Opening");
  for (const square of ["g1", "f3", "b8", "c6", "f1", "c4"] as const) game.choose(square);
  expect(game.position().opening).toBe("Italian Game");
  game.choose("a7");
  game.choose("a5");
  expect(game.position().opening).toBe("Italian Game");
  game.restart();
  expect(game.position().opening).toBe("初始局面");
});

test("different move orders reach the same opening", () => {
  for (const sequence of [
    ["d2", "d4", "d7", "d5", "c2", "c4", "e7", "e6", "b1", "c3", "g8", "f6"],
    ["d2", "d4", "g8", "f6", "c2", "c4", "e7", "e6", "b1", "c3", "d7", "d5"],
  ] as const) {
    const game = createGame();
    for (const square of sequence) game.choose(square);
    expect(game.position().opening).toBe("Queen's Gambit Declined");
  }
});

test("only legal destinations change the position", () => {
  const game = createGame();
  game.choose("e2");
  expect(game.choices().map(move => move.to)).toEqual(["e3", "e4"]);
  game.choose("e5");
  expect(game.position().moves.length).toBe(0);
  game.choose("e2");
  game.choose("e4");
  expect(game.position().white).toBe(false);
  expect(game.position().moves.length).toBe(1);
});

test("checkmate ends play until restart", () => {
  const game = createGame();
  for (const square of ["f2", "f3", "e7", "e5", "g2", "g4", "d8", "h4"] as const) game.choose(square);
  expect(game.position().status).toBe("黑方获胜");
  expect(game.position().last?.san).toBe("Qh4#");
  game.restart();
  expect(game.position().over).toBe(false);
  expect(game.position().moves.length).toBe(0);
});

test("resigning awards the opponent and preserves the final position", () => {
  const game = createGame();
  game.choose("e2");
  game.choose("e4");
  game.choose("d7");
  game.finish("resign");
  expect(game.position().status).toBe("白方获胜");
  expect(game.position().result).toEqual({ reason: "黑方投降", score: "1–0" });
  expect(game.selected()).toBeUndefined();
  game.choose("d7");
  game.choose("d5");
  game.finish("draw");
  expect(game.position().last?.san).toBe("e4");
  expect(game.position().status).toBe("白方获胜");
  game.restart();
  expect(game.position().over).toBe(false);
  game.finish("resign");
  expect(game.position().status).toBe("黑方获胜");
});

test("promotion waits for the player to pick a piece", () => {
  const game = createGame("7k/P7/8/8/8/8/8/7K w - - 0 1");
  game.choose("a7");
  game.choose("a8");
  expect(game.promotion().length).toBe(4);
  expect(game.position().moves.length).toBe(0);
  game.play(game.promotion().find(move => move.promotion === "r")!);
  expect(game.position().board[0]?.type).toBe("r");
});
