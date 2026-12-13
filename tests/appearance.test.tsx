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

for (const colorScheme of ["light", "dark"] as const) {
  test(`appearance cycles, persists and restores a ${colorScheme} system`, async () => {
    const app = await open("../App.tsx", { colorScheme });
    const square = () => app.viewStyle("id:a8")!.backgroundColor;
    const initial = square();
    await app.press("id:e2");
    for (const mode of ["light", "dark", "system"] as const) {
      await app.press("id:appearance");
      expect(app.storage().appearance).toBe(mode);
      expect(square() === initial).toBe(mode === "system" || mode === colorScheme);
      const restored = await open("../App.tsx", { colorScheme, storage: app.storage() });
      expect(restored.viewStyle("id:a8")!.backgroundColor).toBe(square());
      await restored.setColorScheme(colorScheme === "light" ? "dark" : "light");
      expect(restored.viewStyle("id:a8")!.backgroundColor === square()).toBe(mode !== "system");
    }
    await app.press("id:e4");
    expect(app.texts()).toContain("King's Pawn Opening");
  });
}
