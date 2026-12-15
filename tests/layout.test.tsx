import { expect, open, test } from "nsh/test";

test("the final evaluation fits to the left without displacing the board", async () => {
  const app = await open("../App.tsx", { width: 320, height: 800 });
  const before = app.layout("id:chessboard");
  expect(app.layout("id:evaluation-bar")).toBeNull();
  await app.press("投降");
  await app.press("确认投降");
  expect(app.layout("id:chessboard")).toEqual(before);
  for (const width of [266, 320, 390, 860, 1280]) {
    await app.setViewport(width, 800);
    const bar = app.layout("id:evaluation-bar")!;
    const board = app.layout("id:chessboard")!;
    expect(bar.x).toBeGreaterThanOrEqual(0);
    expect(bar.x + bar.width).toBeLessThan(board.x - 3);
    expect(bar.y).toBe(board.y - 3);
    expect(bar.height).toBe(board.height + 6);
    expect(app.layout("id:evaluation-fill")!.height).toBe((bar.height - 4) / 2);
  }
  await app.press("新对局");
  expect(app.layout("id:evaluation-bar")).toBeNull();
});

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
  test(`${platform} centers the board and game panel together in wide windows`, async () => {
    const app = await open("../App.tsx", { platform, width: 1280, height: 820 });
    const board = app.layout("id:chessboard")!;
    const sidebar = app.layout("id:sidebar")!;
    expect(board.x - 3).toBe(1280 - sidebar.x - sidebar.width);
    expect(app.layout("text:初始局面")!.x).toBeGreaterThan(board.x + board.width);
    await app.press("id:e2");
    if (platform !== "web") {
      await app.rightClick("id:g4");
      await app.press("id:e4");
      expect(app.texts()).toContain("等待第一步");
    }
  });
}

test("resizing centers the entire game and keeps the actions in view", async () => {
  const app = await open("../App.tsx", { width: 1440, height: 900 });
  await app.press("id:e2");
  await app.press("id:e4");
  for (const width of [1440, 1281, 1024, 960, 861, 860, 859, 604, 390, 320, 266, 1600]) {
    await app.setViewport(width, 900);
    const board = app.layout("id:chessboard")!;
    const action = app.layout("text:投降")!;
    const sidebar = app.layout("id:sidebar")!;
    const right = sidebar.x + sidebar.width;
    expect(Math.abs((board.x - 3 + right) / 2 - width / 2)).toBeLessThanOrEqual(0.5);
    expect(board.width).toBe(board.height);
    expect(right + 4).toBeLessThanOrEqual(width - 16);
    expect(app.texts()).toContain("King's Pawn Opening");
    expect(action.x + action.width).toBeLessThan(width);
    if (width < 860) {
      expect(sidebar.x).toBe(board.x - 3);
      expect(sidebar.width).toBe(board.width + 6);
      expect(sidebar.y).toBeGreaterThan(board.y + board.height);
    } else {
      expect(sidebar.x).toBeGreaterThan(board.x + board.width);
    }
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
