import { expect, open, test } from "nsh/test";

test("dragging works for both colors and ignores illegal drops", async () => {
  const app = await open("../App.tsx");
  expect(app.texts()).toContain("初始局面");
  const size = app.layout("id:e2")!.width;
  await app.drag("id:e2", { x: 0, y: -3 * size });
  expect(app.texts()).toContain("等待第一步");
  await app.dragAndHold("id:e2", { x: 0, y: -2 * size });
  expect(app.layout("id:dragged")).not.toBeNull();
  await app.drop();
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

test("capture markers include en passant and disappear after the capture", async () => {
  const app = await open("../App.tsx");
  for (const square of ["e2", "e4", "a7", "a6", "e4", "e5", "d7", "d5", "e5"]) {
    await app.press(`id:${square}`);
  }
  expect(app.layout("id:capture")).not.toBeNull();
  await app.press("id:d6");
  expect(app.texts()).toContain("exd6");
  expect(app.layout("id:capture")).toBeNull();
});
