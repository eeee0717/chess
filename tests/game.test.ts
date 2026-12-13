import { Chess, SQUARES } from "chess.js";
import { expect, test } from "nsh/test";
import { openings } from "../src/game/openings";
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
  expect(openings.size).toBe(3865);
  expect(new Set(openings.values()).size).toBe(140);
  for (const white of [["d4", "c4", "Nc3"], ["c4", "Nc3", "d4"], ["c4", "d4", "Nc3"]]) {
    const replies = ["d5", "e6", "Nf6"];
    for (const first of replies) {
      for (const second of replies.filter(move => move !== first)) {
        const third = replies.find(move => move !== first && move !== second)!;
        const chess = new Chess();
        const game = createGame();
        for (const move of [white[0], first, white[1], second, white[2], third]) game.play(chess.move(move));
        expect(game.position().opening).toBe("Queen's Gambit Declined");
      }
    }
  }
});

test("only the 20 legal first moves change the position", () => {
  const legal = new Set(new Chess().moves({ verbose: true }).map(move => move.lan));
  expect(legal.size).toBe(20);
  const game = createGame();
  for (const from of SQUARES) {
    for (const to of SQUARES) {
      game.choose(from);
      game.choose(to);
      expect(game.position().last?.lan).toBe(legal.has(from + to) ? from + to : undefined);
      if (game.position().last) game.restart();
      const selected = game.selected();
      if (selected) game.choose(selected);
    }
  }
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

test("promotion blocks unrelated moves and endings for either side and every piece", () => {
  for (const [fen, from, to] of [
    ["7k/P7/8/8/8/8/8/7K w - - 0 1", "a7", "a8"],
    ["7K/8/8/8/8/8/p7/7k b - - 0 1", "a2", "a1"],
  ] as const) {
    const other = new Chess(fen).moves({ square: "h1", verbose: true })[0];
    for (const piece of ["q", "r", "b", "n"]) {
      const game = createGame(fen);
      game.choose(from);
      game.choose(to);
      expect(game.promotion().length).toBe(4);
      game.finish("draw");
      game.play(other);
      expect(game.position().moves.length).toBe(0);
      game.play(game.promotion().find(move => move.promotion === piece)!);
      expect(game.position().board[SQUARES.indexOf(to)]?.type).toBe(piece);
      expect(game.promotion()).toEqual([]);
    }
  }
});

for (const seed of [1, 3, 17, 42, 73, 1009, 2026, 65537]) {
  test(`legal play agrees with chess.js and keeps old snapshots, seed ${seed}`, () => {
    const game = createGame();
    const reference = new Chess();
    const history: string[] = [];
    let random = seed;
    for (let ply = 0; ply < 48 && !reference.isGameOver(); ply++) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      const options = reference.moves();
      const move = reference.move(options[random % options.length]);
      const previous = game.position();
      game.choose(move.from);
      game.choose(move.to);
      if (move.promotion) game.play(move);
      history.push(move.san);
      const current = game.position();
      expect(previous.moves.length).toBe(ply);
      expect(current.last?.after).toBe(reference.fen());
      expect(current.board).toEqual(reference.board().flat());
      expect(current.over).toBe(reference.isGameOver());
      expect(current.check).toBe(reference.isCheck());
      expect(current.white).toBe(reference.turn() === "w");
      expect(current.moves.map(entry => entry.san)).toEqual(history);
      expect(game.selected()).toBeUndefined();
      expect(game.choices()).toEqual([]);
    }
    game.finish(seed % 2 ? "draw" : "resign");
    const final = game.position();
    expect(final.over).toBe(true);
    for (const square of SQUARES) game.choose(square);
    game.finish("resign");
    expect(game.position()).toBe(final);
    game.restart();
    expect(game.position()).toEqual(createGame().position());
  });
}

test("mate, stalemate, material, fifty moves and repetition match the engine", () => {
  for (const fen of [
    "7k/6Q1/6K1/8/8/8/8/8 b - - 0 1",
    "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
    "7k/8/8/8/8/8/8/K7 w - - 0 1",
    "7k/8/8/8/8/8/8/KR6 w - - 100 51",
    "7k/8/8/8/8/8/8/K6r w - - 0 1",
  ]) {
    const chess = new Chess(fen);
    const state = createGame(fen).position();
    expect(state.over).toBe(chess.isGameOver());
    expect(state.result?.score).toBe(chess.isCheckmate() ? "1–0" : chess.isDraw() ? "½–½" : undefined);
  }
  const game = createGame();
  for (const repeated of [false, true]) {
    for (const square of ["g1", "f3", "g8", "f6", "f3", "g1", "f6", "g8"] as const) game.choose(square);
    expect(game.position().over).toBe(repeated);
  }
});
