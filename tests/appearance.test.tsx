import { expect, open, test } from "nsh/test";

test("system appearance updates the board without changing the game", async () => {
  const app = await open("../App.tsx", { colorScheme: "light" });
  const square = () => app.viewStyle("id:a8")!.backgroundColor;
  const light = square();
  await app.press("id:e2");
  await app.press("id:e4");
  await app.setColorScheme("dark");
  expect(square()).not.toBe(light);
  expect(app.texts()).toContain("King's Pawn Opening");
  expect(app.texts()).toContain("黑方走棋");
  await app.setColorScheme("light");
  expect(square()).toBe(light);
});

test("manual appearance persists and can return to system", async () => {
  const app = await open("../App.tsx", { colorScheme: "light" });
  const light = app.viewStyle("id:a8")!.backgroundColor;
  await app.press("id:appearance");
  expect(app.storage().appearance).toBe("light");
  expect(app.viewStyle("id:a8")!.backgroundColor).toBe(light);
  await app.press("id:appearance");
  const dark = app.viewStyle("id:a8")!.backgroundColor;
  expect(dark).not.toBe(light);
  expect(app.storage().appearance).toBe("dark");
  const restored = await open("../App.tsx", { colorScheme: "light", storage: app.storage() });
  expect(restored.viewStyle("id:a8")!.backgroundColor).toBe(dark);
  await restored.press("id:appearance");
  expect(restored.storage().appearance).toBe("system");
  expect(restored.viewStyle("id:a8")!.backgroundColor).toBe(light);
  await restored.setColorScheme("dark");
  expect(restored.viewStyle("id:a8")!.backgroundColor).toBe(dark);
});
