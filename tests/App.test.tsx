import { expect, open, test } from "nsh/test";

test("names stay left and captures and material lead align right without moving the board", async () => {
  const app = await open("../App.tsx", { width: 320, height: 800 });
  const board = app.layout("id:chessboard")!;
  for (const square of ["e2", "e4", "d7", "d5", "e4", "d5"]) await app.press(`id:${square}`);
  expect(app.texts()).toContain("+1");
  const lead = app.layout("id:advantage-w")!;
  expect(lead.x + lead.width).toBe(board.x + board.width + 3);
  expect(app.layout("id:captured-w-0")!.x).toBeLessThan(lead.x);
  expect(app.layout("id:captured-b-0")).toBeNull();
  await app.press("id:d8");
  await app.press("id:d5");
  expect(app.texts()).not.toContain("+1");
  expect(app.layout("id:chessboard")).toEqual(board);
  const top = app.layout("id:captured-b-0")!;
  const bottom = app.layout("id:captured-w-0")!;
  expect(top.y + top.height).toBeLessThan(board.y);
  expect(bottom.y).toBeGreaterThan(board.y + board.height);
  expect(bottom.y + bottom.height).toBeLessThan(app.layout("id:sidebar")!.y);
  for (const width of [266, 390, 1280]) {
    await app.setViewport(width, 850);
    const current = app.layout("id:chessboard")!;
    const right = current.x + current.width + 3;
    for (const [name, color] of [["黑方", "b"], ["白方", "w"]]) {
      const label = app.layout(`text:${name}`)!;
      const item = app.layout(`id:captured-${color}-0`)!;
      expect(label.x).toBe(current.x - 3 + 20);
      expect(Math.abs(label.y + label.height / 2 - item.y - item.height / 2)).toBeLessThanOrEqual(1);
      expect(Math.abs(item.x + item.width - right)).toBeLessThanOrEqual(1);
    }
  }
});

test("history appends each new round below the previous one and follows the latest move", async () => {
  const app = await open("../App.tsx", { width: 390, height: 740 });
  for (const square of ["e2", "e4", "e7", "e5", "g1", "f3"]) await app.press(`id:${square}`);
  expect(app.layout("text:1.")!.y).toBeLessThan(app.layout("text:2.")!.y);
  expect(app.layout("text:e4")!.y).toBe(app.layout("text:e5")!.y);
  expect(app.layout("text:e5")!.y).toBeLessThan(app.layout("text:Nf3")!.y);
  for (const square of ["b8", "c6", "f1", "c4", "g8", "f6", "d2", "d3", "f8", "c5"]) await app.press(`id:${square}`);
  const history = app.layout("id:move-history")!;
  const latest = app.layout("text:Bc5")!;
  expect(latest.y).toBeGreaterThanOrEqual(history.y);
  expect(latest.y + latest.height).toBeLessThanOrEqual(history.y + history.height);
});

test("dragging works for both colors and ignores illegal drops", async () => {
  const app = await open("../App.tsx");
  expect(app.texts()).toContain("初始局面");
  const size = app.layout("id:e2")!.width;
  for (const [from, dx, dy] of [["e2", 0, -3], ["a2", -1, 0], ["h2", 1, -1], ["b1", 0, 1]] as const) {
    await app.drag(`id:${from}`, { x: dx * size, y: dy * size });
    expect(app.layout("id:dragged")).toBeNull();
    expect(app.texts()).toContain("等待第一步");
    expect(app.texts()).toContain("白方走棋");
  }
  await app.drag("id:e2", { x: 0, y: -2 * size });
  expect(app.texts()).toContain("e4");
  expect(app.texts()).not.toContain("1 步");
  expect(app.texts()).toContain("King's Pawn Opening");
  expect(app.texts()).not.toContain("悔棋");
  await app.drag("id:c7", { x: 0, y: 2 * size });
  expect(app.texts()).toContain("c5");
  expect(app.texts()).toContain("Sicilian Defense");
  await app.press("id:g1");
  await app.press("id:f3");
  expect(app.texts()).toContain("Nf3");
});

test("declining a draw continues play and accepting ends the game", async () => {
  const app = await open("../App.tsx");
  await app.press("和棋");
  await app.press("拒绝");
  await app.press("id:e2");
  await app.press("id:e4");
  await app.press("和棋");
  expect(app.texts()).toContain("黑方提议和棋");
  await app.press("同意和棋");
  expect(app.texts()).toContain("½–½");
  expect(app.texts()).toContain("e4");
  await app.press("新对局");
  expect(app.texts()).toContain("白方走棋");
});

for (const [moves, target, san] of [
  ["e2 e4 d7 d5 e4", "d5", "exd5"],
  ["e2 e4 d7 d5 g1 f3 d5", "e4", "dxe4"],
  ["e2 e4 a7 a6 e4 e5 d7 d5 e5", "d6", "exd6"],
  ["a2 a3 e7 e5 a3 a4 e5 e4 d2 d4 e4", "d3", "exd3"],
]) {
  test(`capture marker covers only the capture square and clears after ${san}`, async () => {
    const app = await open("../App.tsx");
    for (const square of moves.split(" ")) await app.press(`id:${square}`);
    expect(app.layout("id:capture")).toEqual(app.layout(`id:${target}`));
    await app.press(`id:${target}`);
    expect(app.texts()).toContain(san);
    expect(app.layout("id:capture")).toBeNull();
  });
}
