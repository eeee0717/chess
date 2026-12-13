import { expect, test } from "nsh/test";
import { createMarks, squareAt } from "../src/board/marks";

test("the edge belongs to only one board cell", () => {
  expect(squareAt({ x: 0, y: 0 })).toBe("a8");
  expect(squareAt({ x: 4, y: 6 })).toBe("e2");
  expect(squareAt({ x: 8, y: 5 })).toBeUndefined();
  expect(squareAt({ x: -0.1, y: 6 })).toBeUndefined();
});

test("a second mark changes color or removes the matching shape", () => {
  const marks = createMarks();
  function circle(color: "red" | "blue") {
    const pointer = { x: 4.5, y: 4.5, color };
    marks.draw({ phase: "start", ...pointer });
    marks.draw({ phase: "end", ...pointer });
  }
  circle("red");
  circle("blue");
  expect(marks.marks()).toEqual([{ from: "e4", to: "e4", color: "blue" }]);
  circle("blue");
  expect(marks.marks()).toEqual([]);
});

test("arrows snap until the pointer leaves the board, and cancel cleanly", () => {
  const marks = createMarks();
  const start = { phase: "start", x: 0.5, y: 0.5, color: "green" } as const;
  const end = { phase: "end", x: 4.5, y: 1.5, color: "green" } as const;
  marks.draw(start);
  marks.draw(end);
  expect(marks.marks()[0].to).toBe("e8");
  marks.draw(start);
  marks.draw({ ...start, phase: "move", x: -1 });
  marks.draw(end);
  expect(marks.marks()[1].to).toBe("e7");
  marks.draw(start);
  marks.draw({ phase: "cancel" });
  expect(marks.preview()).toBeUndefined();
  expect(marks.marks().length).toBe(2);
  marks.clear();
  expect(marks.marks()).toEqual([]);
});
