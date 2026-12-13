import { expect, open, test } from "nsh/test";

for (const platform of ["ios", "android"] as const) {
  test(`${platform} respects safe areas and supports touch moves`, async () => {
    const safeArea = { top: 62, bottom: 34, left: 0, right: 0 };
    const app = await open("../App.tsx", { platform, width: 402, height: 874, safeArea });
    const board = app.layout("id:chessboard")!;
    expect(board.x + board.width / 2).toBe(402 / 2);
    expect(app.layout("text:Chess")!.y).toBeGreaterThanOrEqual(safeArea.top);
    expect(board.x).toBeGreaterThanOrEqual(safeArea.left + 16);
    expect(board.x + board.width).toBeLessThanOrEqual(402 - safeArea.right - 16);
    const restart = app.layout("text:新对局")!;
    expect(restart.y + restart.height).toBeLessThanOrEqual(874 - safeArea.bottom - 16);
    await app.drag("id:e2", { x: 0, y: -board.height / 4 });
    expect(app.texts()).toContain("King's Pawn Opening");
  });
}

for (const platform of ["macos", "windows", "linux", "web"] as const) {
  test(`${platform} places the game panel beside the board in wide windows`, async () => {
    const app = await open("../App.tsx", { platform, width: 1280, height: 820 });
    const board = app.layout("id:chessboard")!;
    expect(board.x + board.width / 2).toBe(1280 / 2);
    expect(app.layout("text:初始局面")!.x).toBeGreaterThan(board.x + board.width);
    await app.press("id:e2");
    if (platform !== "web") {
      await app.rightClick("id:g4");
      await app.press("id:e4");
      expect(app.texts()).toContain("等待第一步");
    }
  });
}

test("resizing keeps the board centered and the game actions in view", async () => {
  const app = await open("../App.tsx", { width: 1440, height: 900 });
  for (const width of [1440, 1024, 960, 390, 1600]) {
    await app.setViewport(width, 900);
    const board = app.layout("id:chessboard")!;
    const action = app.layout("text:投降")!;
    expect(board.x + board.width / 2).toBe(width / 2);
    expect(action.x + action.width).toBeLessThan(width);
    if (width < 1024) expect(action.y).toBeGreaterThan(board.y + board.height);
    else expect(action.x).toBeGreaterThan(board.x + board.width);
  }
});

test("the piece follows the pointer until dropped", async () => {
  const app = await open("../App.tsx");
  const size = app.layout("id:e2")!.width;
  await app.dragAndHold("id:e2", { x: 0, y: -2 * size });
  expect(app.layout("id:dragged")).not.toBeNull();
  await app.drop();
  expect(app.layout("id:dragged")).toBeNull();
  expect(app.texts()).toContain("e4");
});
